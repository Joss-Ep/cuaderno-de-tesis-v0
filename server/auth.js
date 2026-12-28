'use strict';

const { createHash, randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const { HttpError, readJson, json, text } = require('./http');

const stretch = promisify(scrypt);
const sessionSeconds = 60 * 60 * 8;
const hashToken = token => createHash('sha256').update(token).digest('hex');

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
  return { username: row.username, name: row.name, email: row.email };
}

function validNewPassword(password) {
  return typeof password === 'string' && password.length >= 14 && password.length <= 128 && !password.includes('\0');
}

function createAuth(db, { secure, setupToken, demo }) {
  const cookieName = secure ? '__Host-ars_session' : 'ars_session';
  const secureFlag = secure ? '; Secure' : '';
  const cookie = (value, seconds) => [
    cookieName + '=' + value,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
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
    const result = await db.query(
      'SELECT a.* FROM ars.sessions s JOIN ars.admin a ON a.singleton=s.admin_id WHERE s.token_hash=$1 AND s.expires_at>now()',
      [tokenHash]
    );
    return result.rows[0] || null;
  }

  async function createSession(response, revision) {
    const token = randomBytes(32).toString('hex');
    await db.query('DELETE FROM ars.sessions WHERE expires_at <= now()');
    const result = await db.query(
      `WITH current_admin AS (SELECT singleton FROM ars.admin WHERE revision=$2 FOR UPDATE)
       INSERT INTO ars.sessions (token_hash, expires_at)
       SELECT $1, now() + interval '8 hours' FROM current_admin`,
      [hashToken(token), revision]
    );
    if (!result.rowCount) throw new HttpError(409, 'El perfil ha cambiado. Vuelve a iniciar sesión.');
    response.setHeader('Set-Cookie', cookie(token, sessionSeconds));
  }

  // Límites persistentes y atómicos para que se apliquen también con varias instancias.
  async function countAttempt(scope, maximum) {
    const { rows } = await db.query(`
      INSERT INTO ars.auth_attempts (scope, attempts, reset_at) VALUES ($1, 1, now() + interval '15 minutes')
      ON CONFLICT (scope) DO UPDATE
      SET attempts=CASE WHEN ars.auth_attempts.reset_at <= now() THEN 1 ELSE least(ars.auth_attempts.attempts + 1, 1000) END,
          reset_at=CASE WHEN ars.auth_attempts.reset_at <= now() THEN excluded.reset_at ELSE ars.auth_attempts.reset_at END
      RETURNING attempts`, [scope]);
    if (rows[0].attempts > maximum) throw new HttpError(429, 'Espera unos minutos antes de volver a intentarlo.');
  }

  async function allowNextLogin(scope) {
    await db.query('DELETE FROM ars.auth_attempts WHERE scope=$1', [scope]);
  }

  async function seedDemo() {
    if (!demo) return;
    await db.query(
      "INSERT INTO ars.admin (username, name, password_hash) VALUES ('admin', 'Administrador', $1) ON CONFLICT DO NOTHING",
      [await hashPassword('admin')]
    );
  }

  async function state(request, response) {
    const admin = await getSession(request);
    const existing = await db.query('SELECT 1 FROM ars.admin');
    json(response, 200, {
      admin: admin && safeProfile(admin),
      canSetup: Boolean(setupToken && !existing.rowCount),
    });
  }

  async function setup(request, response) {
    const values = await readJson(request);
    if (!setupToken) throw new HttpError(404, 'La configuración inicial no está activa.');
    if ((await db.query('SELECT 1 FROM ars.admin')).rowCount) {
      throw new HttpError(409, 'La cuenta de administración ya fue configurada.');
    }
    await countAttempt('setup', 8);
    if (typeof values.code !== 'string' || values.code.length > 256 ||
        !timingSafeEqual(Buffer.from(hashToken(values.code)), Buffer.from(hashToken(setupToken)))) {
      throw new HttpError(403, 'El código de configuración no es válido.');
    }
    if (!validNewPassword(values.password)) throw new HttpError(400, 'Usa entre 14 y 128 caracteres para la contraseña.');
    const name = text(values.name, 100, 'nombre', true);
    const result = await db.query(`
      INSERT INTO ars.admin (username, name, password_hash) VALUES ('admin', $1, $2)
      ON CONFLICT DO NOTHING RETURNING *
    `, [name, await hashPassword(values.password)]);
    if (!result.rowCount) throw new HttpError(409, 'La cuenta de administración ya fue configurada.');
    await allowNextLogin('setup');
    await createSession(response, result.rows[0].revision);
    json(response, 201, { admin: safeProfile(result.rows[0]) });
  }

  async function login(request, response) {
    const values = await readJson(request);
    const username = text(values.username, 40, 'usuario').toLowerCase();
    if (typeof values.password !== 'string' || !values.password.length || values.password.length > 128 || !username) {
      throw new HttpError(400, 'Escribe tu usuario y contraseña.');
    }
    const { rows: [admin] } = await db.query('SELECT * FROM ars.admin');
    if (!admin) throw new HttpError(401, 'Configura primero tu acceso de administración.');
    await countAttempt('login', 12);
    const verified = await verifyPassword(values.password, admin.password_hash);
    if (!verified || username !== admin.username) throw new HttpError(401, 'Usuario o contraseña incorrectos.');
    await allowNextLogin('login');
    await createSession(response, admin.revision);
    json(response, 200, { admin: safeProfile(admin) });
  }

  async function logout(request, response) {
    await db.query('DELETE FROM ars.sessions WHERE token_hash=$1', [requestToken(request)]);
    response.setHeader('Set-Cookie', cookie('', 0));
    json(response, 200, { ok: true });
  }

  async function profile(request, response, admin) {
    const values = await readJson(request);
    const name = text(values.name, 100, 'nombre', true);
    const username = text(values.username, 40, 'usuario', true).toLowerCase();
    const email = text(values.email, 180, 'correo');
    if (!/^[a-z0-9_][a-z0-9_.-]{2,39}$/.test(username)) {
      throw new HttpError(400, 'Usa entre 3 y 40 letras sin tilde, números, puntos, guiones o guiones bajos en el usuario.');
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Revisa el correo.');
    const sensitive = username !== admin.username || Boolean(values.password);
    let passwordHash = admin.password_hash;
    if (sensitive) {
      await countAttempt('profile', 12);
      if (typeof values.currentPassword !== 'string' || values.currentPassword.length > 128 ||
          !await verifyPassword(values.currentPassword, admin.password_hash)) {
        throw new HttpError(400, 'La contraseña actual no coincide.');
      }
      await allowNextLogin('profile');
      if (values.password) {
        if (!validNewPassword(values.password)) throw new HttpError(400, 'Usa entre 14 y 128 caracteres para la contraseña nueva.');
        passwordHash = await hashPassword(values.password);
      }
    }
    const result = await db.query(`
      WITH changed AS (
        UPDATE ars.admin SET name=$1, username=$2, email=$3, password_hash=$4, revision=revision+1, updated_at=now()
        WHERE revision=$5 RETURNING *
      ), revoked AS (
        DELETE FROM ars.sessions WHERE $6::boolean AND EXISTS (SELECT 1 FROM changed)
      )
      SELECT * FROM changed
    `, [name, username, email, passwordHash, admin.revision, sensitive]);
    if (!result.rowCount) throw new HttpError(409, 'El perfil cambió en otra sesión. Actualiza la página.');
    if (sensitive) await createSession(response, result.rows[0].revision);
    json(response, 200, { admin: safeProfile(result.rows[0]) });
  }

  return { state, setup, login, logout, profile, getSession, seedDemo };
}

module.exports = { createAuth };
