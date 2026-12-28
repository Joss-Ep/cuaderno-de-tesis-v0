'use strict';

const { randomUUID } = require('node:crypto');
const { HttpError, readJson, json, text } = require('./http');

const categories = ['proyecto', 'integral', 'datos', 'cierre'];
const stages = ['consulta', 'cotizado', 'en_curso', 'revision', 'cerrado'];
const serviceColumns = 'slug, category, label, title, description, cta, active, position';
const projectColumns = `p.id, p.title, p.client, p.contact, p.university, p.career, p.status,
  p.due_date::text AS due_date, p.service_slug, p.notes, p.archived, p.updated_at`;

function dateValue(value) {
  if (!value) return null;
  const valid = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && value.slice(0, 4) !== '0000';
  const date = valid ? new Date(value + 'T00:00:00Z') : new Date(NaN);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new HttpError(400, 'Revisa la fecha de entrega.');
  }
  return value;
}

function createCrm(db) {
  async function catalog() {
    return (await db.query(`SELECT ${serviceColumns} FROM ars.services WHERE active ORDER BY position, title`)).rows;
  }

  async function listServices(response) {
    const result = await db.query(`SELECT ${serviceColumns} FROM ars.services ORDER BY position, title`);
    json(response, 200, { services: result.rows });
  }

  async function saveService(request, response, slug) {
    const data = await readJson(request);
    const category = data.category;
    const position = Number(data.position);
    if (!categories.includes(category) || !Number.isInteger(position) || position < 1 || position > 9999 ||
        typeof data.active !== 'boolean') {
      throw new HttpError(400, 'Revisa la categoría, el orden y la visibilidad.');
    }
    const values = [
      category, text(data.label, 50, 'etiqueta', true), text(data.title, 100, 'nombre', true),
      text(data.description, 500, 'descripción', true), text(data.cta, 60, 'texto del enlace', true),
      data.active, position,
    ];
    if (slug) {
      const result = await db.query(`
        UPDATE ars.services SET category=$1, label=$2, title=$3, description=$4, cta=$5,
          active=$6, position=$7, updated_at=now() WHERE slug=$8 RETURNING ${serviceColumns}
      `, [...values, slug]);
      if (!result.rowCount) throw new HttpError(404, 'No encontramos el servicio.');
      return json(response, 200, { service: result.rows[0] });
    }
    const id = 'serv-' + randomUUID();
    const result = await db.query(`
      INSERT INTO ars.services (category, label, title, description, cta, active, position, slug)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING ${serviceColumns}
    `, [...values, id]);
    json(response, 201, { service: result.rows[0] });
  }

  async function listProjects(response, params) {
    const search = text(params.get('q'), 100, 'búsqueda');
    const status = params.get('status') || null;
    if (status && !stages.includes(status)) throw new HttpError(400, 'Selecciona un estado válido.');
    const archived = params.get('archived') === 'true';
    const offset = Number(params.get('offset') || 0);
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1000000) throw new HttpError(400, 'Página no válida.');
    const { rows } = await db.query(`
      SELECT ${projectColumns}, s.title AS service_title
      FROM ars.projects p LEFT JOIN ars.services s ON s.slug=p.service_slug
      WHERE p.archived=$1 AND ($2::text IS NULL OR p.status=$2)
        AND ($3='' OR strpos(lower(concat_ws(' ', p.title, p.client, p.university, p.career)), lower($3))>0)
      ORDER BY p.updated_at DESC, p.id DESC LIMIT 31 OFFSET $4
    `, [archived, status, search, offset]);
    json(response, 200, { projects: rows.slice(0, 30), more: rows.length > 30 });
  }

  async function saveProject(request, response, id) {
    const data = await readJson(request);
    if (!stages.includes(data.status)) throw new HttpError(400, 'Selecciona un estado válido.');
    const service = text(data.service_slug, 64, 'servicio') || null;
    if (service && !(await db.query('SELECT 1 FROM ars.services WHERE slug=$1', [service])).rowCount) {
      throw new HttpError(400, 'Selecciona un servicio del catálogo.');
    }
    const values = [
      text(data.title, 180, 'proyecto', true), text(data.client, 150, 'cliente', true),
      text(data.contact, 120, 'contacto'), text(data.university, 150, 'universidad'),
      text(data.career, 110, 'carrera'), data.status, dateValue(data.due_date), service,
      text(data.notes, 3500, 'notas'),
    ];
    if (id) {
      const result = await db.query(`
        UPDATE ars.projects p SET title=$1, client=$2, contact=$3, university=$4, career=$5, status=$6,
          due_date=$7, service_slug=$8, notes=$9, updated_at=now() WHERE id=$10 RETURNING ${projectColumns}
      `, [...values, id]);
      if (!result.rowCount) throw new HttpError(404, 'No encontramos el proyecto.');
      return json(response, 200, { project: result.rows[0] });
    }
    const result = await db.query(`
      INSERT INTO ars.projects AS p (title, client, contact, university, career, status, due_date, service_slug, notes, id)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING ${projectColumns}
    `, [...values, randomUUID()]);
    json(response, 201, { project: result.rows[0] });
  }

  async function archiveProject(request, response, id) {
    const data = await readJson(request);
    if (typeof data.archived !== 'boolean') throw new HttpError(400, 'Revisa la acción solicitada.');
    const result = await db.query('UPDATE ars.projects SET archived=$1, updated_at=now() WHERE id=$2', [data.archived, id]);
    if (!result.rowCount) throw new HttpError(404, 'No encontramos el proyecto.');
    json(response, 200, { ok: true });
  }

  return { catalog, listServices, saveService, listProjects, saveProject, archiveProject };
}

module.exports = { createCrm };
