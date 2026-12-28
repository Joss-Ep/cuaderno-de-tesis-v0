'use strict';

const mirrorOrigin = 'https://joss-ep.github.io';
const escapeHtml = text => String(text)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;');

function pageOrigin(url) {
  if (!url) return null;
  const parsed = new URL(url);
  return parsed.origin;
}

function renderHome(template, services) {
  const cards = services.map(({ slug, category, label, title, description, cta }) =>
    '<article class="service-card" data-category="' + escapeHtml(category) + '"><p class="kicker">' +
    escapeHtml(label) + '</p><h3>' + escapeHtml(title) + '</h3><p>' + escapeHtml(description) +
    '</p><a class="text-link" href="#cotizar" data-service="' + escapeHtml(slug) + '">' +
    escapeHtml(cta) + '</a></article>'
  ).join('\n');
  const options = services.map(({ slug, title }) =>
    '<option value="' + escapeHtml(slug) + '">' + escapeHtml(title) + '</option>'
  ).join('');
  return template
    .replace(/<!-- services:start -->[\s\S]*?<!-- services:end -->/, () => cards)
    .replace(/<!-- options:start -->[\s\S]*?<!-- options:end -->/, () => options)
    .replace('id="services-empty" class="empty" hidden', 'id="services-empty" class="empty"' + (services.length ? ' hidden' : ''));
}

module.exports = { renderHome, pageOrigin, mirrorOrigin };
