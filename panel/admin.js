'use strict';

(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const access = $('#access');
  const workspace = $('#workspace');
  const loginForm = $('#login-form');
  const setupForm = $('#setup-form');
  const profileForm = $('#profile-form');
  const projectForm = $('#project-form');
  const serviceForm = $('#service-form');
  const authMessage = $('#auth-message');
  const feedback = $('#feedback');
  const tabs = $$('[data-view]');
  const projectFilters = $('#project-filters');
  const statuses = Object.freeze({ consulta: 'Consulta', cotizado: 'Cotizado', en_curso: 'En curso', revision: 'En revisión', cerrado: 'Cerrado' });
  const categories = Object.freeze({ proyecto: 'Proyecto', integral: 'Proceso completo', datos: 'Datos y resultados', cierre: 'Revisión y defensa' });
  let currentUser;
  let page = 0;
  let filterQuery = new URLSearchParams();
  let projectsRequest = 0;
  let services = [];

  class RequestError extends Error {
    constructor(message, status) {
      super(message);
      this.status = status;
    }
  }

  async function api(path, method = 'GET', data) {
    const options = { method, credentials: 'same-origin', cache: 'no-store' };
    if (method !== 'GET') options.headers = { 'Content-Type': 'application/json' };
    if (data !== undefined) options.body = JSON.stringify(data);
    const endpoint = new URL('../api/admin/' + path, window.location.href);
    const response = await fetch(endpoint, options);
    if (!response.headers.get('Content-Type')?.includes('application/json')) {
      throw new RequestError('Abre el panel desde la dirección del sitio en Render.', response.status);
    }
    const result = await response.json();
    if (!response.ok) throw new RequestError(result.error || 'No se pudo completar la solicitud.', response.status);
    return result;
  }

  function showMessage(node, message = '', error = false) {
    node.textContent = message;
    node.dataset.error = String(error);
  }

  function fields(form) {
    return Object.fromEntries(new FormData(form));
  }

  function assign(form, values) {
    for (const [name, value] of Object.entries(values)) {
      const input = form.elements.namedItem(name);
      if (!input) continue;
      if (input.type === 'checkbox') input.checked = Boolean(value);
      else input.value = value ?? '';
    }
  }

  function authScreen(canSetup, note = '') {
    currentUser = null;
    for (const dialog of $$('dialog[open]')) dialog.close();
    workspace.hidden = true;
    $('#loading').hidden = true;
    access.hidden = false;
    loginForm.hidden = canSetup;
    setupForm.hidden = !canSetup;
    $('#access-title').textContent = canSetup ? 'Activa tu cuenta' : 'Panel de gestión';
    $('#access-copy').textContent = canSetup ? 'Configura el primer acceso de administración.' : 'Inicia sesión para revisar tus proyectos y servicios.';
    showMessage(authMessage, note, Boolean(note));
  }

  function updateIdentity(admin) {
    currentUser = admin;
    $('#welcome').textContent = 'Hola, ' + admin.name + '.';
    profileForm.reset();
    assign(profileForm, admin);
  }

  function errorMessage(error) {
    return error instanceof RequestError ? error.message : 'No se pudo conectar. Inténtalo de nuevo.';
  }

  function report(error, target) {
    if (error.status === 401 && currentUser) {
      authScreen(false, 'Tu sesión terminó. Vuelve a iniciar sesión.');
      return;
    }
    showMessage(target, errorMessage(error), true);
  }

  async function perform(button, status, action) {
    if (button.disabled) return;
    button.disabled = true;
    showMessage(status);
    try {
      await action();
    } catch (error) {
      report(error, status);
    } finally {
      button.disabled = false;
    }
  }

  function submit(form, status, action) {
    form.addEventListener('submit', event => {
      event.preventDefault();
      perform($('button[type=submit]', form), status, () => action(fields(form)));
    });
  }

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function actionButton(text, action) {
    const button = node('button', '', text);
    button.type = 'button';
    button.addEventListener('click', () => perform(button, feedback, action));
    return button;
  }

  function record(title, meta, description, badge, actions) {
    const row = node('article', 'record');
    const copy = node('div', 'record-copy');
    copy.append(node('span', 'badge', badge), node('h3', '', title), node('p', 'muted', meta));
    if (description) copy.append(node('p', '', description));
    const buttons = node('div', 'record-actions');
    buttons.append(...actions);
    row.append(copy, buttons);
    return row;
  }

  async function loadProjects() {
    const request = ++projectsRequest;
    const query = new URLSearchParams(filterQuery);
    query.set('offset', String(page * 30));
    const data = await api('projects?' + query);
    if (request !== projectsRequest) return;
    if (!data.projects.length && page > 0) {
      page -= 1;
      return loadProjects();
    }
    const content = data.projects.map(project => {
      const date = project.due_date && project.due_date.split('-').reverse().join('/');
      const meta = [project.client, project.service_title, date && 'Entrega ' + date].filter(Boolean).join(' · ');
      const description = [project.career, project.university].filter(Boolean).join(' · ');
      const changeArchive = actionButton(project.archived ? 'Restaurar' : 'Archivar', async () => {
        await api('projects/' + project.id + '/archive', 'PUT', { archived: !project.archived });
        await loadProjects();
        showMessage(feedback, project.archived ? 'Proyecto restaurado.' : 'Proyecto archivado.');
      });
      return record(project.title, meta, description, statuses[project.status], [
        actionButton('Editar', () => openProject(project)), changeArchive,
      ]);
    });
    $('#project-list').replaceChildren(...(content.length ? content : [node('p', 'muted', 'No hay proyectos para mostrar con estos filtros.')]));
    $('#project-pager').hidden = !page && !data.more;
    $('#previous-page').disabled = page === 0;
    $('#next-page').disabled = !data.more;
    $('#page-position').textContent = 'Página ' + (page + 1);
  }

  async function loadServices() {
    const result = await api('services');
    services = result.services;
    const rows = services.map(service => record(
      service.title, categories[service.category] + ' · Orden ' + service.position,
      service.description, service.active ? 'Visible' : 'Oculto',
      [actionButton('Editar', () => openService(service))]
    ));
    $('#service-list').replaceChildren(...(rows.length ? rows : [node('p', 'muted', 'Todavía no hay servicios en el catálogo.')]));
  }

  async function showView(view) {
    showMessage(feedback);
    for (const tab of tabs) {
      const active = tab.dataset.view === view;
      $('#view-' + tab.dataset.view).hidden = !active;
      if (active) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    }
    if (view === 'projects') await loadProjects();
    if (view === 'services') await loadServices();
  }

  async function showWorkspace(admin) {
    access.hidden = true;
    $('#loading').hidden = true;
    workspace.hidden = false;
    updateIdentity(admin);
    await showView('projects');
  }

  async function openProject(project = {}) {
    const data = await api('services');
    const select = projectForm.elements.service_slug;
    select.replaceChildren(new Option('Sin servicio asignado', ''), ...data.services.map(
      s => new Option(s.title + (s.active ? '' : ' (oculto)'), s.slug)
    ));
    projectForm.reset();
    projectForm.dataset.id = project.id || '';
    assign(projectForm, project);
    showMessage($('.message', projectForm));
    $('#project-editor-title').textContent = project.id ? 'Editar proyecto' : 'Nuevo proyecto';
    $('#project-dialog').showModal();
  }

  function openService(service = {}) {
    serviceForm.reset();
    serviceForm.dataset.slug = service.slug || '';
    assign(serviceForm, { active: true, position: Math.min(9999, Math.max(0, ...services.map(s => s.position)) + 10), ...service });
    showMessage($('.message', serviceForm));
    $('#service-editor-title').textContent = service.slug ? 'Editar servicio' : 'Nuevo servicio';
    $('#service-dialog').showModal();
  }

  submit(loginForm, authMessage, async data => {
    const { admin } = await api('login', 'POST', data);
    loginForm.reset();
    await showWorkspace(admin);
  });

  submit(setupForm, authMessage, async data => {
    const { admin } = await api('setup', 'POST', data);
    setupForm.reset();
    await showWorkspace(admin);
  });

  submit(profileForm, feedback, async data => {
    const { admin } = await api('profile', 'PUT', data);
    updateIdentity(admin);
    showMessage(feedback, 'Perfil actualizado.');
  });

  submit(projectForm, $('.message', projectForm), async data => {
    const id = projectForm.dataset.id;
    await api(id ? 'projects/' + id : 'projects', id ? 'PUT' : 'POST', data);
    $('#project-dialog').close();
    try {
      await loadProjects();
      showMessage(feedback, 'Proyecto guardado.');
    } catch (error) {
      report(error, feedback);
    }
  });

  submit(serviceForm, $('.message', serviceForm), async data => {
    const slug = serviceForm.dataset.slug;
    data.active = serviceForm.elements.active.checked;
    await api(slug ? 'services/' + slug : 'services', slug ? 'PUT' : 'POST', data);
    $('#service-dialog').close();
    try {
      await loadServices();
      showMessage(feedback, 'Servicio guardado.');
    } catch (error) {
      report(error, feedback);
    }
  });

  submit(projectFilters, feedback, async data => {
    page = 0;
    filterQuery = new URLSearchParams({ q: data.q, status: data.status, archived: String(Boolean(data.archived)) });
    await loadProjects();
  });

  for (const tab of tabs) tab.addEventListener('click', () => perform(tab, feedback, () => showView(tab.dataset.view)));
  for (const button of $$('[data-close]')) button.addEventListener('click', () => button.closest('dialog').close());
  $('#new-project').addEventListener('click', event => perform(event.currentTarget, feedback, () => openProject()));
  $('#new-service').addEventListener('click', () => openService());
  $('#previous-page').addEventListener('click', async () => {
    page = Math.max(0, page - 1);
    try { await loadProjects(); } catch (error) { report(error, feedback); }
  });
  $('#next-page').addEventListener('click', async () => {
    page += 1;
    try { await loadProjects(); } catch (error) { report(error, feedback); }
  });
  $('#logout').addEventListener('click', event => perform(event.currentTarget, feedback, async () => {
    await api('logout', 'POST');
    page = 0;
    projectFilters.reset();
    filterQuery = new URLSearchParams();
    authScreen(false);
  }));

  api('session').then(({ admin, canSetup }) => admin ? showWorkspace(admin) : authScreen(canSetup)).catch(error => {
    if (currentUser) report(error, feedback);
    else authScreen(false, errorMessage(error));
  });
})();
