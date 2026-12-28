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
  const memberForm = $('#member-form');
  const mailForm = $('#mail-form');
  const noteForm = $('#note-form');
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
  let currentView = 'overview';
  let activeProject;
  let mailOperation;
  const money = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });
  const dateLabel = date => date && date.split('-').reverse().join('/');
  const isManager = () => currentUser?.role === 'admin';
  const mailOutcome = new URLSearchParams(window.location.search).get('gmail');
  if (mailOutcome) history.replaceState(null, '', window.location.pathname);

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
    $('#welcome').textContent = admin.name + (isManager() ? ' · Administración' : ' · Colaborador');
    for (const item of $$('[data-admin]')) item.hidden = !isManager();
    for (const nav of tabs) nav.disabled = admin.must_change && nav.dataset.view !== 'profile';
    $('#mine-filter').hidden = !admin.id;
    $('#profile-intro').textContent = admin.must_change ? 'Cambia la contraseña temporal para acceder a los proyectos.' :
      'Configura tu perfil y contraseña.';
    profileForm.reset();
    profileForm.elements.username.readOnly = !isManager();
    profileForm.elements.password.required = admin.must_change;
    profileForm.elements.currentPassword.required = admin.must_change;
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
      const date = dateLabel(project.due_date);
      const meta = [project.client, project.assignee_name, date && 'Entrega ' + date].filter(Boolean).join(' · ');
      const description = [project.service_title, project.next_action,
        project.next_date && 'Seguimiento ' + dateLabel(project.next_date)].filter(Boolean).join(' · ');
      const changeArchive = actionButton(project.archived ? 'Restaurar' : 'Archivar', async () => {
        await api('projects/' + project.id + '/archive', 'PUT', { archived: !project.archived });
        await loadProjects();
        showMessage(feedback, project.archived ? 'Proyecto restaurado.' : 'Proyecto archivado.');
      });
      const actions = [actionButton('Seguimiento', () => openHistory(project.id))];
      if (!project.archived) actions.push(actionButton('Editar', () => openProject(project.id)));
      actions.push(changeArchive);
      const row = record(project.title, meta, description, statuses[project.status], actions);
      row.dataset.priority = project.priority;
      return row;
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
      isManager() ? [actionButton('Editar', () => openService(service))] : []
    ));
    $('#service-list').replaceChildren(...(rows.length ? rows : [node('p', 'muted', 'Todavía no hay servicios en el catálogo.')]));
  }

  async function showView(view) {
    if (currentUser.must_change) view = 'profile';
    if (!isManager() && ['team', 'gmail'].includes(view)) view = 'overview';
    currentView = view;
    showMessage(feedback);
    for (const tab of tabs) {
      const active = tab.dataset.view === view;
      $('#view-' + tab.dataset.view).hidden = !active;
      if (active) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    }
    if (view === 'overview') await loadOverview();
    if (view === 'projects') await loadProjects();
    if (view === 'services') await loadServices();
    if (view === 'team') await loadMembers();
    if (view === 'gmail') await loadGmail();
  }

  async function showWorkspace(admin) {
    access.hidden = true;
    $('#loading').hidden = true;
    workspace.hidden = false;
    updateIdentity(admin);
    await showView(mailOutcome && isManager() ? 'gmail' : 'overview');
    const messages = {
      conectado: 'Gmail vinculado.',
      cancelado: 'Se canceló la autorización de Google.',
      permisos: 'Google no concedió acceso de envío. Vuelve a conectar Gmail.',
      error: 'No se pudo vincular Gmail. Revisa las credenciales y la URI de redirección.',
    };
    if (mailOutcome && messages[mailOutcome]) showMessage(feedback, messages[mailOutcome], mailOutcome !== 'conectado');
  }

  async function openProject(id) {
    const [catalog, directory, detail] = await Promise.all([
      api('services'), api('assignees'), id ? api('projects/' + id) : null,
    ]);
    const project = detail?.project || {};
    projectForm.reset();
    projectForm.elements.service_slug.replaceChildren(new Option('Sin servicio asignado', ''), ...catalog.services.map(
      s => new Option(s.title + (s.active ? '' : ' (oculto)'), s.slug)
    ));
    projectForm.elements.assignee_id.replaceChildren(new Option('Sin asignar', ''), ...directory.people
      .filter(person => person.active || person.id === project.assignee_id)
      .map(person => new Option(person.name + (person.active ? '' : ' (inactivo)'), person.id)));
    projectForm.dataset.id = project.id || '';
    projectForm.dataset.revision = project.revision || '';
    assign(projectForm, { ...project,
      price: project.price_cents ? (project.price_cents / 100).toFixed(2) : '',
      paid: project.paid_cents ? (project.paid_cents / 100).toFixed(2) : '',
    });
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
    const wasTemporary = currentUser.must_change;
    const { admin } = await api('profile', 'PUT', data);
    updateIdentity(admin);
    if (wasTemporary) await showView('overview');
    showMessage(feedback, 'Perfil actualizado.');
  });

  submit(projectForm, $('.message', projectForm), async data => {
    const id = projectForm.dataset.id;
    if (id) data.revision = Number(projectForm.dataset.revision);
    await api(id ? 'projects/' + id : 'projects', id ? 'PUT' : 'POST', data);
    $('#project-dialog').close();
    try {
      if (currentView === 'overview') await loadOverview();
      else await loadProjects();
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
    filterQuery = new URLSearchParams({
      q: data.q, status: data.status, queue: data.queue, archived: String(Boolean(data.archived)), mine: String(Boolean(data.mine)),
    });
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

  async function browseProjects(queue = '', status = '') {
    page = 0;
    projectFilters.reset();
    assign(projectFilters, { queue, status });
    filterQuery = new URLSearchParams({ queue, status });
    await showView('projects');
  }

  async function loadOverview() {
    const { counts, queue } = await api('overview');
    $('#overview-date').textContent = 'Agenda al ' + dateLabel(counts.today);
    const numbers = [
      ['Proyectos abiertos', counts.open],
      ['Consultas', counts.leads, '', 'consulta'],
      ['Entregas vencidas', counts.overdue, 'overdue'],
      ['Entregas en 7 días', counts.due_soon, 'due_soon'],
      ['Saldo por cobrar', money.format(Number(counts.balance) / 100)],
    ];
    const cards = numbers.map(([label, value, filter, state]) => {
      const card = filter || state ? actionButton('', () => browseProjects(filter, state)) : node('div');
      card.className = 'metric' + (filter === 'overdue' && value ? ' urgent' : '');
      card.append(node('strong', '', String(value)), node('span', '', label));
      return card;
    });
    $('#metrics').replaceChildren(...cards);
    const rows = queue.map(item => {
      const late = item.date < counts.today;
      const date = dateLabel(item.date);
      const subtitle = item.kind === 'entrega' ? 'Entrega · ' + date : 'Seguimiento · ' + date;
      const card = record(item.title, item.client, item.kind === 'seguimiento' ? item.next_action : '', subtitle, [
        actionButton('Abrir seguimiento', () => openHistory(item.id)),
      ]);
      if (late) $('.badge', card).classList.add('stale');
      card.dataset.priority = item.priority;
      return card;
    });
    $('#agenda-list').replaceChildren(...(rows.length ? rows : [node('p', 'muted', 'La agenda está al día. Añade una fecha de entrega o seguimiento en un proyecto.')]));
  }

  async function loadMembers() {
    const { members } = await api('team');
    const items = members.map(member => record(member.name, '@' + member.username, member.email,
      !member.active ? 'Inactiva' : member.must_change ? 'Contraseña temporal' : 'Activa',
      [actionButton('Editar acceso', () => openMember(member))]));
    $('#member-list').replaceChildren(...(items.length ? items : [node('p', 'muted', 'Todavía no hay cuentas de colaborador.')]));
  }

  function openMember(member = {}) {
    memberForm.reset();
    memberForm.dataset.id = member.id || '';
    memberForm.elements.password.required = !member.id;
    assign(memberForm, { active: true, ...member });
    $('#member-editor-title').textContent = member.id ? 'Editar cuenta' : 'Nueva cuenta';
    $('#member-password-hint').textContent = member.id ?
      'Déjala vacía para conservarla. Si la cambias, el colaborador deberá elegir otra al ingresar.' :
      'El colaborador deberá cambiarla al iniciar sesión.';
    showMessage($('.message', memberForm));
    $('#member-dialog').showModal();
  }

  async function loadGmail() {
    const status = await api('gmail');
    $('#gmail-state').textContent = status.connected ? 'Gmail conectado · ' + status.sender :
      status.configured ? 'Gmail listo para conectar.' : 'La conexión con Google aún requiere credenciales.';
    $('#gmail-connect').hidden = !status.configured;
    $('#gmail-connect').textContent = status.connected ? 'Volver a conectar' : 'Conectar Gmail';
    $('#gmail-disconnect').hidden = !status.connected;
    $('#gmail-help').hidden = status.configured;
    $('#gmail-uri').textContent = status.redirectUri || '';
    return status;
  }

  const activityLabels = {
    creacion: 'Proyecto registrado', actualizacion: 'Proyecto actualizado', archivo: 'Proyecto archivado',
    restauracion: 'Proyecto restaurado', nota: 'Nota de seguimiento', correo: 'Correo enviado',
  };
  const activityDate = new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Lima',
  });

  async function openHistory(id) {
    const { project, activity } = await api('projects/' + id);
    activeProject = project;
    $('#history-project').textContent = project.title + ' · ' + project.client;
    $('#history-email').hidden = !isManager() || !project.client_email || project.archived;
    const whatsapp = $('#history-whatsapp');
    const phone = project.contact.replace(/[\s()+.-]/g, '');
    const number = /^9\d{8}$/.test(phone) ? '51' + phone : phone;
    whatsapp.hidden = !/^\d{10,15}$/.test(number);
    if (!whatsapp.hidden) whatsapp.href = 'https://wa.me/' + number;
    noteForm.hidden = project.archived;
    noteForm.reset();
    showMessage($('#note-feedback'));
    const entries = activity.map(entry => {
      const item = node('li');
      item.append(node('strong', '', activityLabels[entry.action]),
        node('p', 'muted', entry.actor + ' · ' + activityDate.format(new Date(entry.created_at))));
      if (entry.detail) item.append(node('p', 'activity-text', entry.detail));
      return item;
    });
    $('#history-entries').replaceChildren(...(entries.length ? entries : [node('li', 'muted', 'Todavía no hay actividad registrada.')]));
    const dialog = $('#history-dialog');
    if (!dialog.open) dialog.showModal();
  }

  function mailTemplate() {
    const template = mailForm.elements.template.value;
    const project = activeProject;
    const next = project.next_action ? '\n\nPróximo paso acordado: ' + project.next_action + '.' : '';
    const due = project.due_date ? 'La entrega está prevista para el ' + dateLabel(project.due_date) + '.' :
      'Escríbenos para coordinar la fecha de entrega.';
    const prefix = template === 'due' ? 'Fecha de entrega — ' : 'Seguimiento — ';
    const title = template === 'custom' ? '' : (prefix + project.title).slice(0, 150);
    const message = template === 'custom' ? '' : 'Hola, ' + project.client + '.\n\n' +
      (template === 'due' ? due : 'Te escribimos para dar seguimiento al proyecto «' + project.title + '».') +
      next + '\n\nSaludos,\nArs Quaerendi';
    assign(mailForm, { subject: title, message });
    updateMailLink();
  }

  function updateMailLink() {
    const { recipient, subject, message } = fields(mailForm);
    const params = '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(message);
    $('#mail-local').href = 'mailto:' + encodeURIComponent(recipient).replace('%40','@') + params;
  }

  async function openMail() {
    const status = await api('gmail');
    mailForm.reset();
    mailOperation = crypto.randomUUID();
    assign(mailForm, { recipient: activeProject.client_email });
    mailTemplate();
    $('#mail-send').hidden = !status.connected;
    $('#mail-hint').textContent = status.connected ? 'El correo saldrá desde ' + status.sender + '.' :
      'Conecta Gmail desde Correo o abre el borrador en tu aplicación de correo.';
    showMessage($('#mail-feedback'));
    $('#mail-dialog').showModal();
  }

  submit(memberForm, $('.message', memberForm), async data => {
    const id = memberForm.dataset.id;
    data.active = memberForm.elements.active.checked;
    await api(id ? 'team/' + id : 'team', id ? 'PUT' : 'POST', data);
    $('#member-dialog').close();
    memberForm.reset();
    await loadMembers();
    showMessage(feedback, id ? 'Cuenta actualizada.' : 'Cuenta de colaborador creada.');
  });

  submit(noteForm, $('#note-feedback'), async data => {
    await api('projects/' + activeProject.id + '/notes', 'POST', data);
    await openHistory(activeProject.id);
    showMessage($('#note-feedback'), 'Nota registrada.');
  });

  submit(mailForm, $('#mail-feedback'), async data => {
    if ($('#mail-send').hidden || !window.confirm('¿Enviar este correo a ' + data.recipient + '?')) return;
    await api('projects/' + activeProject.id + '/email', 'POST', { ...data, id: mailOperation });
    $('#mail-dialog').close();
    await openHistory(activeProject.id);
    showMessage($('#note-feedback'), 'Correo enviado.');
  });

  $('#new-member').addEventListener('click', () => openMember());
  $('#overview-new').addEventListener('click', event => perform(event.currentTarget, feedback, () => openProject()));
  $('#browse-projects').addEventListener('click', event => perform(event.currentTarget, feedback, () => browseProjects()));
  $('#history-email').addEventListener('click', event => perform(event.currentTarget, $('#note-feedback'), openMail));
  $('#gmail-connect').addEventListener('click', event => perform(event.currentTarget, feedback, async () => {
    const { url } = await api('gmail/connect', 'POST');
    window.location.assign(url);
  }));
  $('#gmail-disconnect').addEventListener('click', event => perform(event.currentTarget, feedback, async () => {
    if (!window.confirm('¿Desvincular esta cuenta de Gmail del panel?')) return;
    await api('gmail/disconnect', 'POST');
    await loadGmail();
    showMessage(feedback, 'Cuenta desvinculada del panel.');
  }));
  mailForm.elements.template.addEventListener('change', mailTemplate);
  mailForm.addEventListener('input', updateMailLink);

  api('session').then(({ admin, canSetup }) => admin ? showWorkspace(admin) : authScreen(canSetup)).catch(error => {
    if (currentUser) report(error, feedback);
    else authScreen(false, errorMessage(error));
  });
})();
