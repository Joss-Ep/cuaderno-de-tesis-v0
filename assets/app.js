'use strict';

(() => {
  const select = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const progress = select('.reading-progress');
  const form = select('#quote-form');
  const quoteService = select('#quote-service');
  const details = select('#quote-details');
  const preview = select('#quote-message');
  const copyStatus = select('#copy-status');
  const reader = select('#reader');
  const readerContent = select('#reader-content');
  const readerBody = select('.reader-body', reader);
  const readerFigure = select('#reader-figure');
  const readerFooter = select('#reader-footer');
  const readerMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const readerQuote = select('#reader-quote');
  const quick = select('#quick-panel');
  const quickToggle = select('#quick-toggle');
  const mobileNav = select('#mobile-nav');
  const mobileToggle = select('.menu-toggle');
  let readerOpener;
  let readerContact;
  let goToQuote = false;
  let pendingScrollFrame = false;

  function expanded(button, panel, isOpen) {
    button.setAttribute('aria-expanded', String(isOpen));
    panel.hidden = !isOpen;
  }

  function setMenu(isOpen) {
    expanded(mobileToggle, mobileNav, isOpen);
    mobileToggle.setAttribute('aria-label', isOpen ? 'Cerrar menú' : 'Abrir menú');
  }

  mobileToggle.addEventListener('click', () => setMenu(mobileNav.hidden));
  quickToggle.addEventListener('click', () => expanded(quickToggle, quick, quick.hidden));
  const desktop = window.matchMedia('(min-width: 48.001rem)');
  desktop.addEventListener('change', ({ matches }) => { if (matches) setMenu(false); });
  mobileNav.addEventListener('click', (event) => { if (event.target.closest('a')) setMenu(false); });
  quick.addEventListener('click', (event) => { if (event.target.closest('a')) expanded(quickToggle, quick, false); });

  document.addEventListener('click', (event) => {
    if (!quick.hidden && !event.target.closest('.quick-contact')) expanded(quickToggle, quick, false);
    if (!mobileNav.hidden && !event.target.closest('.site-header')) setMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || reader.open) return;
    if (!quick.hidden) {
      expanded(quickToggle, quick, false);
      quickToggle.focus();
    } else if (!mobileNav.hidden) {
      setMenu(false);
      mobileToggle.focus();
    }
  });

  function drawProgress() {
    pendingScrollFrame = false;
    const maximum = document.documentElement.scrollHeight - window.innerHeight;
    const fraction = maximum > 0 ? Math.max(0, Math.min(1, window.scrollY / maximum)) : 0;
    progress.style.transform = 'scaleX(' + fraction + ')';
  }
  function scheduleProgress() {
    if (pendingScrollFrame) return;
    pendingScrollFrame = true;
    requestAnimationFrame(drawProgress);
  }

  window.addEventListener('scroll', scheduleProgress, { passive: true });
  window.addEventListener('resize', scheduleProgress);
  if ('ResizeObserver' in window) new ResizeObserver(scheduleProgress).observe(document.body);
  scheduleProgress();

  const filters = all('[data-filter]');
  const serviceCount = select('#service-count');
  const serviceGrid = select('#service-grid');
  const servicesEmpty = select('#services-empty');
  function showServiceCategory(value) {
    let visible = 0;
    all('[data-category]', serviceGrid).forEach((card) => {
      card.hidden = value !== 'todos' && card.dataset.category !== value;
      if (!card.hidden) visible += 1;
    });
    servicesEmpty.hidden = visible > 0;
    serviceCount.textContent = visible === 1 ? '1 servicio visible.' : visible + ' servicios visibles.';
  }
  filters.forEach((button) => {
    button.addEventListener('click', () => {
      filters.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
      showServiceCategory(button.dataset.filter);
    });
  });

  const normalization = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const search = select('#guide-search');
  const guides = all('.guide-card');
  const guideIndex = guides.map((guide) => normalization(guide.textContent + ' ' + guide.dataset.keywords));
  const guideCount = select('#guide-count');
  const guidesEmpty = select('#guides-empty');

  function filterGuides() {
    const terms = normalization(search.value).split(/\s+/).filter(Boolean);
    let visible = 0;
    guides.forEach((guide, index) => {
      guide.hidden = !terms.every((term) => guideIndex[index].includes(term));
      if (!guide.hidden) visible += 1;
    });
    guidesEmpty.hidden = visible > 0;
    guideCount.textContent = terms.length ? (visible === 1 ? '1 guía' : visible + ' guías') : '';
  }

  search.addEventListener('input', filterGuides);
  select('#clear-search').addEventListener('click', () => {
    search.value = '';
    filterGuides();
    search.focus();
  });

  function caseTable({ caption, columns, rows }) {
    const container = document.createElement('div');
    container.className = 'case-table-wrap';
    container.tabIndex = 0;
    container.setAttribute('role', 'region');
    container.setAttribute('aria-label', caption);
    const table = document.createElement('table');
    table.className = 'case-table case-table--' + columns.length;
    table.createCaption().textContent = caption;
    const header = table.createTHead().insertRow();
    for (const title of columns) {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = title;
      header.append(cell);
    }
    const body = table.createTBody();
    for (const values of rows) {
      const row = body.insertRow();
      values.forEach((value, index) => {
        const cell = document.createElement(index === 0 ? 'th' : 'td');
        if (index === 0) cell.scope = 'row';
        cell.textContent = value;
        row.append(cell);
      });
    }
    container.append(table);
    return container;
  }

  function read(entry, opener) {
    if (!entry || reader.open) return;
    readerOpener = opener;
    readerContact = entry.service;
    goToQuote = false;
    select('#reader-label').textContent = entry.label;
    select('#reader-title').textContent = entry.title;
    select('#reader-intro').textContent = entry.intro;
    reader.classList.toggle('reader-article', Boolean(entry.image));
    readerFigure.hidden = !entry.image;
    readerFigure.replaceChildren();
    if (entry.image) {
      const image = document.createElement('img');
      image.src = 'assets/img/' + entry.image.name + '.webp';
      image.alt = entry.image.alt;
      image.width = 496;
      image.height = 660;
      readerFigure.append(image);
    }
    const blocks = entry.sections.map(([title, text]) => {
      const section = document.createElement('section');
      section.className = 'reader-text';
      const heading = document.createElement('h3');
      const description = document.createElement('p');
      heading.textContent = title;
      description.textContent = text;
      section.append(heading, description);
      return section;
    });
    if (entry.table) blocks.unshift(caseTable(entry.table));
    const visual = readerVisuals.render(entry);
    if (visual) blocks.unshift(visual);
    readerContent.replaceChildren(...blocks);
    readerFooter.hidden = !readerContact;
    reader.showModal();
    readerBody.scrollTop = 0;
  }

  function closeReading() {
    if (!reader.open || reader.classList.contains('is-closing')) return;
    if (readerMotion.matches) {
      reader.close();
      return;
    }
    reader.classList.add('is-closing');
    // Keep the dialog active until the exit transition finishes.
    window.setTimeout(() => reader.close(), 190);
  }

  all('[data-guide], [data-case], [data-info]').forEach((opener) => {
    opener.addEventListener('click', (event) => {
      const key = opener.dataset;
      const entry = key.guide ? readingContent.guides[key.guide] :
        key.case ? readingContent.cases[key.case] : readingContent.info[key.info];
      if (!entry) return;
      event.preventDefault();
      read(entry, opener);
    });
  });

  select('.close-reader').addEventListener('click', closeReading);
  reader.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeReading();
  });
  reader.addEventListener('click', (event) => {
    if (event.target !== reader) return;
    const area = reader.getBoundingClientRect();
    if (event.clientX < area.left || event.clientX > area.right ||
        event.clientY < area.top || event.clientY > area.bottom) closeReading();
  });
  reader.addEventListener('close', () => {
    reader.classList.remove('is-closing');
    if (!goToQuote) {
      readerOpener?.focus({ preventScroll: true });
      return;
    }
    window.location.hash = 'cotizar';
    select('#cotizar').scrollIntoView();
    quoteService.focus({ preventScroll: true });
  });

  function currentMessage() {
    const label = quoteService.value ? quoteService.selectedOptions[0]?.textContent : '';
    return quoteTools.buildMessage(Object.fromEntries(new FormData(form)), label);
  }

  function updatePreview() {
    preview.textContent = currentMessage();
    copyStatus.textContent = '';
  }

  function chooseService(service) {
    const exists = Array.from(quoteService.options).some((option) => option.value === service);
    quoteService.value = exists ? service : '';
    updatePreview();
  }

  serviceGrid.addEventListener('click', (event) => {
    const link = event.target.closest('[data-service]');
    if (link) chooseService(link.dataset.service);
  });

  async function refreshMirrorCatalog() {
    const endpoint = document.body.dataset.catalog;
    if (!endpoint?.startsWith('https://') || window.location.origin !== 'https://joss-ep.github.io') return;
    try {
      const response = await fetch(endpoint, { signal: AbortSignal.timeout(12000) });
      if (!response.ok) return;
      const { services } = await response.json();
      if (!Array.isArray(services) || serviceGrid.contains(document.activeElement) ||
          document.activeElement === quoteService) return;
      const fragment = document.createDocumentFragment();
      const previous = quoteService.value;
      const [placeholder] = quoteService.options;
      const other = Array.from(quoteService.options).find(option => option.value === 'otro');
      const options = [placeholder];
      for (const service of services) {
        const card = document.createElement('article');
        card.className = 'service-card';
        card.dataset.category = service.category;
        const label = document.createElement('p');
        label.className = 'kicker';
        label.textContent = service.label;
        const title = document.createElement('h3');
        title.textContent = service.title;
        const description = document.createElement('p');
        description.textContent = service.description;
        const link = document.createElement('a');
        link.className = 'text-link';
        link.href = '#cotizar';
        link.dataset.service = service.slug;
        link.textContent = service.cta;
        card.append(label, title, description, link);
        fragment.append(card);
        options.push(new Option(service.title, service.slug));
      }
      options.push(other);
      serviceGrid.replaceChildren(fragment);
      quoteService.replaceChildren(...options);
      chooseService(previous);
      showServiceCategory(select('[data-filter][aria-pressed="true"]').dataset.filter);
    } catch {
      // La copia de GitHub Pages conserva el catálogo incluido en el HTML.
    }
  }
  refreshMirrorCatalog();

  readerQuote.addEventListener('click', (event) => {
    event.preventDefault();
    chooseService(readerContact);
    goToQuote = true;
    closeReading();
  });

  const academicKeys = ['carrera', 'universidad'];
  function syncAcademicFields() {
    academicKeys.forEach((key) => {
      const show = quoteTools.isOther(form.elements[key].value);
      const field = form.elements[key + '_otra'];
      select('[data-other="' + key + '"]', form).hidden = !show;
      field.disabled = !show;
      field.required = show;
      if (!show) field.setCustomValidity('');
    });
  }

  function refreshForm(event) {
    event.target.setCustomValidity?.('');
    syncAcademicFields();
    updatePreview();
  }

  form.addEventListener('input', refreshForm);
  form.addEventListener('change', refreshForm);
  syncAcademicFields();
  updatePreview();

  select('#copy-message').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(currentMessage());
      copyStatus.textContent = 'Mensaje copiado.';
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(preview);
      selection.removeAllRanges();
      selection.addRange(range);
      copyStatus.textContent = 'El mensaje está seleccionado. Cópialo desde tu navegador.';
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!details.value.trim()) {
      details.setCustomValidity('Escribe qué necesitas revisar.');
      details.reportValidity();
      return;
    }
    const academicInputs = academicKeys.flatMap((key) => [form.elements[key], form.elements[key + '_otra']]);
    const blank = academicInputs.find((field) => !field.disabled && !field.value.trim());
    if (blank) {
      blank.setCustomValidity('Escribe o selecciona una opción.');
      blank.reportValidity();
      return;
    }
    const target = new FormData(form).get('contacto');
    const link = document.createElement('a');
    link.href = quoteTools.whatsappUrl(target, currentMessage());
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.click();
  });

  function initGallery() {
    const gallery = select('.experience-gallery');
    const slides = all('.gallery-slide', gallery);
    const controls = select('.gallery-controls', gallery);
    const position = select('.gallery-position', gallery);
    const status = select('.gallery-status', gallery);
    const toggle = select('[data-gallery="pause"]', gallery);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let current = 0;
    let playing = !motion.matches;
    let visible = !('IntersectionObserver' in window);
    let hovered = false;
    let timer;

    function show(index, announce) {
      current = (index + slides.length) % slides.length;
      slides.forEach((slide, i) => {
        slide.classList.toggle('is-current', i === current);
        slide.setAttribute('aria-hidden', String(i !== current));
      });
      const label = (current + 1) + ' de ' + slides.length;
      position.textContent = label;
      if (announce) status.textContent = 'Testimonio ' + label + '.';
    }

    function schedule() {
      window.clearTimeout(timer);
      toggle.textContent = playing ? 'Pausar galería' : 'Reproducir galería';
      if (!playing || !visible || hovered || document.hidden || gallery.contains(document.activeElement)) return;
      timer = window.setTimeout(() => {
        show(current + 1, false);
        schedule();
      }, 6500);
    }

    controls.addEventListener('click', (event) => {
      const command = event.target.closest('[data-gallery]')?.dataset.gallery;
      if (command === 'pause') {
        playing = !playing;
      } else if (command) {
        show(current + (command === 'next' ? 1 : -1), true);
      }
      schedule();
    });
    gallery.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') hovered = true;
      schedule();
    });
    gallery.addEventListener('pointerleave', () => { hovered = false; schedule(); });
    gallery.addEventListener('focusin', schedule);
    gallery.addEventListener('focusout', () => requestAnimationFrame(schedule));
    motion.addEventListener('change', ({ matches }) => {
      if (matches) playing = false;
      schedule();
    });
    document.addEventListener('visibilitychange', schedule);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }, { threshold: 0.2 }).observe(gallery);
    }
    controls.hidden = false;
    schedule();
  }

  initGallery();
  select('.send-button').disabled = false;
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const observer = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        target.classList.add('reveal');
        observer.unobserve(target);
      }
    }, { rootMargin: '0px 0px -5% 0px', threshold: 0.12 });
    all('.section-heading').forEach((heading) => observer.observe(heading));
  }
})();
