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
  const serviceCards = all('[data-category]');
  const serviceCount = select('#service-count');
  filters.forEach((button) => {
    button.addEventListener('click', () => {
      const value = button.dataset.filter;
      filters.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
      let visible = 0;
      serviceCards.forEach((card) => {
        card.hidden = value !== 'todos' && card.dataset.category !== value;
        if (!card.hidden) visible += 1;
      });
      serviceCount.textContent = visible + ' servicios visibles.';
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
    table.className = 'case-table';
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
    if (!entry) return;
    readerOpener = opener;
    readerContact = entry.service;
    goToQuote = false;
    select('#reader-label').textContent = entry.label;
    select('#reader-title').textContent = entry.title;
    select('#reader-intro').textContent = entry.intro;
    const blocks = entry.sections.flatMap(([title, text]) => {
      const heading = document.createElement('h3');
      const description = document.createElement('p');
      heading.textContent = title;
      description.textContent = text;
      return [heading, description];
    });
    if (entry.table) blocks.unshift(caseTable(entry.table));
    readerContent.replaceChildren(...blocks);
    readerQuote.hidden = !readerContact;
    reader.showModal();
    reader.scrollTop = 0;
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

  select('.close-reader').addEventListener('click', () => reader.close());
  reader.addEventListener('click', (event) => {
    if (event.target !== reader) return;
    const area = reader.getBoundingClientRect();
    if (event.clientX < area.left || event.clientX > area.right ||
        event.clientY < area.top || event.clientY > area.bottom) reader.close();
  });
  reader.addEventListener('close', () => {
    if (!goToQuote) readerOpener?.focus({ preventScroll: true });
  });

  function currentMessage() {
    return quoteTools.buildMessage(Object.fromEntries(new FormData(form)));
  }

  function updatePreview() {
    preview.textContent = currentMessage();
    copyStatus.textContent = '';
  }

  function chooseService(service) {
    if (!Object.hasOwn(quoteTools.services, service)) return;
    quoteService.value = service;
    updatePreview();
  }

  all('[data-service]').forEach((link) => {
    link.addEventListener('click', () => chooseService(link.dataset.service));
  });

  readerQuote.addEventListener('click', () => {
    chooseService(readerContact);
    goToQuote = true;
    reader.close();
  });
  form.addEventListener('input', () => {
    details.setCustomValidity('');
    form.elements.carrera.setCustomValidity('');
    form.elements.universidad.setCustomValidity('');
    updatePreview();
  });
  form.addEventListener('change', updatePreview);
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
    const blank = [form.elements.carrera, form.elements.universidad].find((field) => !field.value.trim());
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
      if (announce) status.textContent = 'Fotografía ' + label + '.';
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
