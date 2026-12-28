'use strict';

const { randomUUID } = require('node:crypto');
const { HttpError, readJson, json, text } = require('./http');
const { emailAddress, identifier } = require('./validation');
const { transaction } = require('./db');

const categories = ['proyecto', 'integral', 'datos', 'cierre'];
const stages = ['consulta', 'cotizado', 'en_curso', 'revision', 'cerrado'];
const serviceColumns = 'slug, category, label, title, description, cta, active, position';
const priorities = ['baja', 'normal', 'alta'];
const stagesLabel = { consulta: 'Consulta', cotizado: 'Cotizado', en_curso: 'En curso', revision: 'En revisión', cerrado: 'Cerrado' };
const today = "(now() AT TIME ZONE 'America/Lima')::date";
const projectColumns = `p.id, p.title, p.client, p.contact, p.university, p.career, p.status,
  p.due_date::text AS due_date, p.service_slug, p.notes, p.archived, p.updated_at, p.revision,
  p.priority, p.assignee_id, p.next_action, p.next_date::text AS next_date, p.client_email, p.price_cents, p.paid_cents`;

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

  async function teamDirectory(response) {
    const result = await db.query('SELECT id, name, active FROM ars.members ORDER BY active DESC, name');
    json(response, 200, { people: result.rows });
  }

  async function overview(response) {
    const counts = await db.query(`
      SELECT count(*) FILTER (WHERE status <> 'cerrado')::int AS open,
        count(*) FILTER (WHERE status='consulta')::int AS leads,
        count(*) FILTER (WHERE status <> 'cerrado' AND due_date < ${today})::int AS overdue,
        count(*) FILTER (WHERE status <> 'cerrado' AND due_date BETWEEN ${today} AND ${today}+7)::int AS due_soon,
        coalesce(sum(price_cents - paid_cents) FILTER (WHERE status NOT IN ('consulta','cotizado')),0)::text AS balance,
        ${today}::text AS today
      FROM ars.projects WHERE NOT archived
    `);
    const queue = await db.query(`
      SELECT p.id, p.title, p.client, p.status, p.priority, p.next_action, d.kind, d.date::text AS date
      FROM ars.projects p
      CROSS JOIN LATERAL (VALUES ('entrega',p.due_date),('seguimiento',p.next_date)) d(kind,date)
      WHERE NOT p.archived AND p.status <> 'cerrado' AND d.date <= ${today}+7
      ORDER BY d.date ASC, p.title, d.kind LIMIT 10
    `);
    json(response, 200, { counts: counts.rows[0], queue: queue.rows });
  }

  async function listProjects(response, params, account) {
    const search = text(params.get('q'), 100, 'búsqueda');
    const status = params.get('status') || null;
    const queue = params.get('queue') || '';
    if (status && !stages.includes(status)) throw new HttpError(400, 'Selecciona un estado válido.');
    if (!['', 'overdue', 'due_soon', 'followup', 'priority'].includes(queue)) {
      throw new HttpError(400, 'Selecciona un filtro válido.');
    }
    const archived = params.get('archived') === 'true';
    const mine = params.get('mine') === 'true' && account.id ? account.id : null;
    const offset = Number(params.get('offset') || 0);
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1000000) throw new HttpError(400, 'Página no válida.');
    const { rows } = await db.query(`
      SELECT ${projectColumns}, s.title AS service_title, m.name AS assignee_name
      FROM ars.projects p LEFT JOIN ars.services s ON s.slug=p.service_slug
      LEFT JOIN ars.members m ON m.id=p.assignee_id
      WHERE p.archived=$1 AND ($2::text IS NULL OR p.status=$2)
        AND ($3='' OR strpos(lower(concat_ws(' ', p.title, p.client, p.university, p.career)), lower($3))>0)
        AND ($5::uuid IS NULL OR p.assignee_id=$5)
        AND CASE $6::text
          WHEN 'overdue' THEN p.status <> 'cerrado' AND p.due_date < ${today}
          WHEN 'due_soon' THEN p.status <> 'cerrado' AND p.due_date BETWEEN ${today} AND ${today}+7
          WHEN 'followup' THEN p.status <> 'cerrado' AND p.next_date <= ${today}+7
          WHEN 'priority' THEN p.priority='alta' AND p.status <> 'cerrado'
          ELSE true END
      ORDER BY p.updated_at DESC, p.id DESC LIMIT 31 OFFSET $4
    `, [archived, status, search, offset, mine, queue]);
    json(response, 200, { projects: rows.slice(0, 30), more: rows.length > 30 });
  }

  async function findProject(client, id, lock = false) {
    const result = await client.query(`SELECT ${projectColumns} FROM ars.projects p WHERE p.id=$1 ${lock ? 'FOR UPDATE' : ''}`, [id]);
    if (!result.rowCount) throw new HttpError(404, 'No encontramos el proyecto.');
    return result.rows[0];
  }

  async function addActivity(client, id, account, action, detail) {
    await client.query('INSERT INTO ars.project_activity (id, project_id, actor, action, detail) VALUES ($1,$2,$3,$4,$5)',
      [randomUUID(), id, account.name, action, detail]);
  }

  async function showProject(response, id) {
    const [project, activity] = await Promise.all([
      findProject(db, id),
      db.query('SELECT id, actor, action, detail, created_at FROM ars.project_activity WHERE project_id=$1 ORDER BY created_at DESC LIMIT 40', [id]),
    ]);
    json(response, 200, { project, activity: activity.rows });
  }

  function amount(value, label) {
    const raw = String(value || '0').trim();
    if (!/^\d{1,7}(?:[.,]\d{1,2})?$/.test(raw)) throw new HttpError(400, 'Revisa «' + label + '».');
    const [whole, fraction = ''] = raw.split(/[.,]/);
    return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  }

  async function saveProject(request, response, id, account) {
    const data = await readJson(request);
    if (!stages.includes(data.status) || !priorities.includes(data.priority)) throw new HttpError(400, 'Revisa el estado y la prioridad.');
    const service = text(data.service_slug, 64, 'servicio') || null;
    if (service && !(await db.query('SELECT 1 FROM ars.services WHERE slug=$1', [service])).rowCount) {
      throw new HttpError(400, 'Selecciona un servicio del catálogo.');
    }
    const paid = amount(data.paid, 'abono');
    const price = amount(data.price, 'importe acordado');
    if (paid > price) throw new HttpError(400, 'El abono no puede superar el importe acordado.');
    const assignee = data.assignee_id ? identifier(data.assignee_id) : null;
    const values = [
      text(data.title, 180, 'proyecto', true), text(data.client, 150, 'cliente', true),
      text(data.contact, 120, 'contacto'), text(data.university, 150, 'universidad'),
      text(data.career, 110, 'carrera'), data.status, dateValue(data.due_date), service,
      text(data.notes, 3500, 'notas'), assignee, data.priority,
      text(data.next_action, 220, 'próximo paso'), dateValue(data.next_date),
      emailAddress(data.client_email), price, paid,
    ];
    const record = await transaction(db, async client => {
      const previous = id ? await findProject(client, id, true) : null;
      if (previous && Number(data.revision) !== previous.revision) {
        throw new HttpError(409, 'Alguien editó este proyecto. Vuelve a abrirlo para ver los cambios.');
      }
      if (previous?.archived) throw new HttpError(409, 'Restaura el proyecto antes de editarlo.');
      if (assignee && assignee !== previous?.assignee_id &&
          !(await client.query('SELECT 1 FROM ars.members WHERE id=$1 AND active FOR SHARE', [assignee])).rowCount) {
        throw new HttpError(400, 'Selecciona un responsable activo.');
      }
      if (previous) {
        const result = await client.query(`
          UPDATE ars.projects p SET title=$1, client=$2, contact=$3, university=$4, career=$5, status=$6,
            due_date=$7, service_slug=$8, notes=$9, assignee_id=$10, priority=$11, next_action=$12,
            next_date=$13, client_email=$14, price_cents=$15, paid_cents=$16, updated_at=now(),
            revision=revision+1 WHERE id=$17 RETURNING ${projectColumns}
        `, [...values, id]);
        const detail = previous.status === data.status ? 'Se actualizaron los datos del proyecto.' :
          stagesLabel[previous.status] + ' → ' + stagesLabel[data.status];
        await addActivity(client, id, account, 'actualizacion', detail);
        return result.rows[0];
      }
      const result = await client.query(`
        INSERT INTO ars.projects AS p (title, client, contact, university, career, status, due_date, service_slug,
          notes, assignee_id, priority, next_action, next_date, client_email, price_cents, paid_cents, id)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING ${projectColumns}
      `, [...values, randomUUID()]);
      await addActivity(client, result.rows[0].id, account, 'creacion', stagesLabel[data.status]);
      return result.rows[0];
    });
    json(response, id ? 200 : 201, { project: record });
  }

  async function archiveProject(request, response, id, account) {
    const data = await readJson(request);
    if (typeof data.archived !== 'boolean') throw new HttpError(400, 'Revisa la acción solicitada.');
    await transaction(db, async client => {
      const previous = await findProject(client, id, true);
      if (previous.archived === data.archived) return;
      await client.query('UPDATE ars.projects SET archived=$1, revision=revision+1, updated_at=now() WHERE id=$2', [data.archived, id]);
      await addActivity(client, id, account, data.archived ? 'archivo' : 'restauracion', '');
    });
    json(response, 200, { ok: true });
  }

  async function noteProject(request, response, id, account) {
    const data = await readJson(request);
    const note = text(data.note, 1500, 'nota', true);
    await transaction(db, async client => {
      const project = await findProject(client, id, true);
      if (project.archived) throw new HttpError(409, 'Restaura el proyecto antes de registrar notas.');
      await addActivity(client, id, account, 'nota', note);
      await client.query('UPDATE ars.projects SET updated_at=now() WHERE id=$1', [id]);
    });
    json(response, 201, { ok: true });
  }

  return { catalog, listServices, saveService, listProjects, saveProject, archiveProject, showProject,
    noteProject, overview, teamDirectory, findProject, addActivity };
}

module.exports = { createCrm };
