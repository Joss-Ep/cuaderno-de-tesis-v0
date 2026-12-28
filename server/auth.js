'use strict';

const { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const { HttpError, readJson, json, text } = require('./http');
const { transaction } = require('./db');
const { emailAddress, userName } = require('./validation');

const stretch = promisify(scrypt);
const sessionSeconds = 60 * 60 * 8;
const hashToken = token => createHash('sha256').update(token).digest('hex');
const adminFields = "NULL::uuid AS id, username, name, email, password_hash, revision, 'admin' AS role, false AS must_change";
const memberFields = "id, username, name, email, password_hash, revision, 'colaborador' AS role, must_change";
const fallbackHash = '00000000000000000000000000000000:' + '0'.repeat(128);

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await stretch(password, salt, 64);
  return salt + ':' + hash.toString('hex');
}

async function verifyPassword(password, encoded) {
  const [salt, hex] = encoded.split(':');
  const expected = Buffer.from(hex, 'hex');
  const actual = await stretch(password, salt, 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function safeProfile(row) {
  const { id, username, name, email, role, must_change } = row;
  return { id, username, name, email, role, must_change };
}

function checkPassword(password) {
  if (typeof password !== 'string' || password.length < 14 || password.length > 128 || password.includes('\0')) {
    throw new HttpError(400, 'Usa entre 14 y 128 caracteres para la contraseña.');
  }
}

async function checkAvailable(client, username, memberId = null, editingAdmin = false) {
  await client.query("SELECT pg_advisory_xact_lock(hashtext('ars-usernames'))");
  const { rowCount } = await client.query(`
    SELECT 1 FROM ars.admin WHERE username=$1 AND NOT $3::boolean
    UNION ALL
    SELECT 1 FROM ars.members WHERE username=$1 AND id IS DISTINCT FROM $2::uuid
  `, [username, memberId, editingAdmin]);
  if (rowCount) throw new HttpError(409, 'Ese nombre de usuario ya existe.');
}

function createAuth(db, { secure, setupToken, demo }) {
  const cookieName = secure ? '__Host-ars_session' : 'ars_session';
  const secureFlag = secure ? '; Secure' : '';
  const cookie = (value, seconds) => [
    cookieName + '=' + value,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=' + seconds,
  ].join('; ') + secureFlag;

  function requestToken(request) {
    const pair = (request.headers.cookie || '').split(';').map(item => item.trim())
      .find(item => item.startsWith(cookieName + '='));
    const token = pair?.slice(cookieName.length + 1);
    return token && /^[a-f0-9]{64}$/.test(token) ? hashToken(token) : null;
  }

  async function getSession(request) {
    const tokenHash = requestToken(request);
    if (!tokenHash) return null;
    const { rows } = await db.query(`
      SELECT ${adminFields} FROM ars.admin a WHERE EXISTS (
        SELECT 1 FROM ars.sessions s WHERE s.admin_id=a.singleton AND s.token_hash=$1 AND s.expires_at>now()
      )
      UNION ALL
      SELECT ${memberFields} FROM ars.members m WHERE m.active AND EXISTS (
        SELECT 1 FROM ars.sessions s WHERE s.member_id=m.id AND s.token_hash=$1 AND s.expires_at>now()
      )
    `, [tokenHash]);
    return rows[0] || null;
  }

  async function createSession(response, account) {
    const token = randomBytes(32).toString('hex');
    await db.query('DELETE FROM ars.sessions WHERE expires_at <= now()');
    const result = await db.query(account.role === 'admin' ? `
      WITH current_account AS (SELECT singleton FROM ars.admin WHERE revision=$2 FOR UPDATE)
      INSERT INTO ars.sessions (token_hash, expires_at)
      SELECT $1, now() + interval '8 hours' FROM current_account
    ` : `
      WITH current_account AS (SELECT id FROM ars.members WHERE id=$3 AND active AND revision=$2 FOR UPDATE)
      INSERT INTO ars.sessions (token_hash, expires_at, admin_id, member_id)
      SELECT $1, now() + interval '8 hours', NULL, id FROM current_account
    `, account.role === 'admin' ? [hashToken(token), account.revision] : [hashToken(token), account.revision, account.id]);
    if (!result.rowCount) throw new HttpError(409, 'La cuenta cambió. Vuelve a iniciar sesión.');
    response.setHeader('Set-Cookie', cookie(token, sessionSeconds));
  }

  async function countAttempt(scope, maximum) {
    const { rows } = await db.query(`
      INSERT INTO ars.auth_attempts (scope, attempts, reset_at) VALUES ($1, 1, now() + interval '15 minutes')
      ON CONFLICT (scope) DO UPDATE
      SET attempts=CASE WHEN ars.auth_attempts.reset_at <= now() THEN 1 ELSE least(ars.auth_attempts.attempts + 1, 1000) END,
          reset_at=CASE WHEN ars.auth_attempts.reset_at <= now() THEN excluded.reset_at ELSE ars.auth_attempts.reset_at END
      RETURNING attempts`, [scope]);
    if (rows[0].attempts > maximum) throw new HttpError(429, 'Espera unos minutos antes de volver a intentarlo.');
  }

  async function seedDemo() {
    if (!demo) return;
    await db.query(
      "INSERT INTO ars.admin (username, name, password_hash) VALUES ('admin', 'Administrador', $1) ON CONFLICT DO NOTHING",
      [await hashPassword('admin')]
    );
  }

  async function state(request, response) {
    const account = await getSession(request);
    const existing = await db.query('SELECT 1 FROM ars.admin');
    json(response, 200, { admin: account && safeProfile(account), canSetup: Boolean(setupToken && !existing.rowCount) });
  }

  async function setup(request, response) {
    const values = await readJson(request);
    if (!setupToken) throw new HttpError(404, 'La configuración inicial no está activa.');
    if ((await db.query('SELECT 1 FROM ars.admin')).rowCount) throw new HttpError(409, 'La cuenta principal ya está configurada.');
    await countAttempt('setup', 8);
    if (typeof values.code !== 'string' || values.code.length > 256 ||
        !timingSafeEqual(Buffer.from(hashToken(values.code)), Buffer.from(hashToken(setupToken)))) {
      throw new HttpError(403, 'El código de configuración no es válido.');
    }
    checkPassword(values.password);
    const name = text(values.name, 100, 'nombre', true);
    const result = await db.query(`
      INSERT INTO ars.admin (username, name, password_hash) VALUES ('admin', $1, $2)
      ON CONFLICT DO NOTHING RETURNING ${adminFields}
    `, [name, await hashPassword(values.password)]);
    if (!result.rowCount) throw new HttpError(409, 'La cuenta principal ya está configurada.');
    await createSession(response, result.rows[0]);
    json(response, 201, { admin: safeProfile(result.rows[0]) });
  }

  async function login(request, response) {
    const values = await readJson(request);
    const username = text(values.username, 40, 'usuario').toLowerCase();
    if (typeof values.password !== 'string' || !values.password.length || values.password.length > 128 || !username) {
      throw new HttpError(400, 'Escribe tu usuario y contraseña.');
    }
    const scope = 'login:' + hashToken(username);
    const { rows: [account] } = await db.query(`
      SELECT ${adminFields} FROM ars.admin WHERE username=$1
      UNION ALL
      SELECT ${memberFields} FROM ars.members WHERE username=$1 AND active
    `, [username]);
    await countAttempt(account ? scope : 'login:unknown', account ? 12 : 30);
    const verified = await verifyPassword(values.password, account?.password_hash || fallbackHash);
    if (!account || !verified) throw new HttpError(401, 'Usuario o contraseña incorrectos.');
    await db.query('DELETE FROM ars.auth_attempts WHERE scope=$1 OR reset_at <= now()', [scope]);
    await createSession(response, account);
    json(response, 200, { admin: safeProfile(account) });
  }

  async function logout(request, response) {
    await db.query('DELETE FROM ars.sessions WHERE token_hash=$1', [requestToken(request)]);
    response.setHeader('Set-Cookie', cookie('', 0));
    json(response, 200, { ok: true });
  }

  async function profile(request, response, account) {
    const values = await readJson(request);
    const name = text(values.name, 100, 'nombre', true);
    const isAdmin = account.role === 'admin';
    const username = isAdmin ? userName(values.username) : account.username;
    const email = emailAddress(values.email);
    const sensitive = username !== account.username || Boolean(values.password);
    if (account.must_change && !values.password) throw new HttpError(400, 'Cambia la contraseña temporal para continuar.');
    let passwordHash = account.password_hash;
    if (sensitive) {
      const scope = 'profile:' + (account.id || 'admin');
      await countAttempt(scope, 12);
      if (typeof values.currentPassword !== 'string' || values.currentPassword.length > 128 ||
          !await verifyPassword(values.currentPassword, account.password_hash)) {
        throw new HttpError(400, 'La contraseña actual no coincide.');
      }
      await db.query('DELETE FROM ars.auth_attempts WHERE scope=$1', [scope]);
      if (values.password) {
        checkPassword(values.password);
        if (values.password === values.currentPassword) throw new HttpError(400, 'Elige una contraseña distinta a la actual.');
        passwordHash = await hashPassword(values.password);
      }
    }
    const row = await transaction(db, async client => {
      if (username !== account.username) await checkAvailable(client, username, null, true);
      const result = await client.query(isAdmin ? `
        UPDATE ars.admin SET name=$1, username=$2, email=$3, password_hash=$4, revision=revision+1, updated_at=now()
        WHERE revision=$5 RETURNING ${adminFields}
      ` : `
        UPDATE ars.members SET name=$1, username=$2, email=$3, password_hash=$4, must_change=false, revision=revision+1, updated_at=now()
        WHERE revision=$5 AND id=$6 AND active RETURNING ${memberFields}
      `, isAdmin ? [name, username, email, passwordHash, account.revision] : [name, username, email, passwordHash, account.revision, account.id]);
      if (!result.rowCount) throw new HttpError(409, 'El perfil cambió en otra sesión. Actualiza la página.');
      if (sensitive) {
        if (isAdmin) await client.query('DELETE FROM ars.sessions WHERE admin_id IS TRUE');
        else await client.query('DELETE FROM ars.sessions WHERE member_id=$1', [account.id]);
      }
      return result.rows[0];
    });
    if (sensitive) await createSession(response, row);
    json(response, 200, { admin: safeProfile(row) });
  }

  async function listMembers(response) {
    const result = await db.query('SELECT id, username, name, email, active, must_change FROM ars.members ORDER BY active DESC, name');
    json(response, 200, { members: result.rows });
  }

  async function saveMember(request, response, id) {
    const values = await readJson(request);
    const username = userName(values.username);
    const name = text(values.name, 100, 'nombre', true);
    const email = emailAddress(values.email);
    if (typeof values.active !== 'boolean') throw new HttpError(400, 'Revisa el estado de la cuenta.');
    let passwordHash = null;
    if (!id || values.password) {
      checkPassword(values.password);
      passwordHash = await hashPassword(values.password);
    }
    const row = await transaction(db, async client => {
      await checkAvailable(client, username, id);
      const columns = 'id, username, name, email, active, must_change';
      if (!id) {
        const created = await client.query(`
          INSERT INTO ars.members (id, username, name, email, active, password_hash)
          VALUES ($1,$2,$3,$4,$5,$6) RETURNING ${columns}
        `, [randomUUID(), username, name, email, values.active, passwordHash]);
        return created.rows[0];
      }
      const result = await client.query(`
        UPDATE ars.members SET username=$2, name=$3, email=$4, active=$5,
          password_hash=COALESCE($6,password_hash), must_change=($6 IS NOT NULL OR must_change),
          revision=revision+1, updated_at=now() WHERE id=$1 RETURNING ${columns}
      `, [id, username, name, email, values.active, passwordHash]);
      if (!result.rowCount) throw new HttpError(404, 'No encontramos esa cuenta.');
      await client.query('DELETE FROM ars.sessions WHERE member_id=$1', [id]);
      return result.rows[0];
    });
    json(response, id ? 200 : 201, { member: row });
  }

  return { state, setup, login, logout, profile, getSession, seedDemo, listMembers, saveMember, requestToken };
}

module.exports = { createAuth, hashToken };
