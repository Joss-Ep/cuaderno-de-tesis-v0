'use strict';

const { createCipheriv, createDecipheriv, createHash, randomBytes } = require('node:crypto');
const { OAuth2Client } = require('google-auth-library');
const MailComposer = require('nodemailer/lib/mail-composer');
const { HttpError, readJson, json, text } = require('./http');
const { hashToken } = require('./auth');
const { emailAddress, identifier } = require('./validation');
const { transaction } = require('./db');

const sendScope = 'https://www.googleapis.com/auth/gmail.send';
const sendEndpoint = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';

function createMailer(db, crm, auth, { publicUrl, clientId, clientSecret, tokenKey }) {
  const key = tokenKey && /^[A-Za-z0-9_-]{43}$/.test(tokenKey) ? Buffer.from(tokenKey, 'base64url') : null;
  const ready = Boolean(publicUrl && clientId && clientSecret && key?.length === 32);
  const redirectUri = publicUrl && new URL('/api/admin/gmail/callback', publicUrl).href;
  const google = () => new OAuth2Client({
    clientId, clientSecret, redirectUri,
    transporterOptions: { timeout: 12000, retry: false },
  });

  function encrypt(token) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
    return [iv, cipher.getAuthTag(), encrypted].map(part => part.toString('base64url')).join('.');
  }

  function decrypt(data) {
    const [iv, tag, content] = data.split('.').map(part => Buffer.from(part, 'base64url'));
    const cipher = createDecipheriv('aes-256-gcm', key, iv);
    cipher.setAuthTag(tag);
    return Buffer.concat([cipher.update(content), cipher.final()]).toString('utf8');
  }

  async function status(response) {
    const { rows: [row] } = await db.query('SELECT sender FROM ars.gmail_connection');
    json(response, 200, { configured: ready, connected: ready && Boolean(row), sender: row?.sender || '', redirectUri });
  }

  async function connect(request, response) {
    if (!ready) throw new HttpError(503, 'Faltan las credenciales de Google en Render.');
    const state = randomBytes(32).toString('base64url');
    const verifier = randomBytes(48).toString('base64url');
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    await db.query('DELETE FROM ars.gmail_flow WHERE expires_at <= now() OR session_hash=$1', [auth.requestToken(request)]);
    await db.query(`
      INSERT INTO ars.gmail_flow (state_hash, session_hash, verifier, expires_at)
      VALUES ($1,$2,$3,now() + interval '10 minutes')
    `, [hashToken(state), auth.requestToken(request), verifier]);
    const url = google().generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: ['openid', 'email', sendScope],
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    });
    json(response, 200, { url });
  }

  async function callback(request, response, params) {
    const redirect = result => {
      response.writeHead(303, { Location: '/panel/?gmail=' + result, 'Referrer-Policy': 'no-referrer' });
      response.end();
    };
    const state = params.get('state');
    if (!ready || !state || !/^[A-Za-z0-9_-]{43}$/.test(state)) return redirect('error');
    const { rows: [flow] } = await db.query(`
      DELETE FROM ars.gmail_flow WHERE state_hash=$1 AND session_hash=$2 AND expires_at>now() RETURNING verifier
    `, [hashToken(state), auth.requestToken(request)]);
    if (!flow) return redirect('error');
    if (params.has('error')) return redirect('cancelado');
    const code = params.get('code');
    if (!code || code.length > 2000) return redirect('error');
    try {
      const client = google();
      const { tokens } = await client.getToken({ code, codeVerifier: flow.verifier });
      if (!tokens.refresh_token || !tokens.id_token || !tokens.scope?.split(' ').includes(sendScope)) {
        return redirect('permisos');
      }
      const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: clientId });
      const googleAccount = ticket.getPayload();
      const sender = emailAddress(googleAccount?.email);
      if (!sender || !googleAccount.email_verified) return redirect('error');
      await db.query(`
        INSERT INTO ars.gmail_connection (sender, refresh_token_enc) VALUES ($1,$2)
        ON CONFLICT (singleton) DO UPDATE SET sender=excluded.sender,
          refresh_token_enc=excluded.refresh_token_enc, updated_at=now()
      `, [sender, encrypt(tokens.refresh_token)]);
      return redirect('conectado');
    } catch (error) {
      console.error('No se pudo vincular Gmail:', error.name);
      return redirect('error');
    }
  }

  async function disconnect(request, response) {
    await transaction(db, async client => {
      await client.query('DELETE FROM ars.gmail_flow WHERE session_hash=$1', [auth.requestToken(request)]);
      await client.query('DELETE FROM ars.gmail_connection');
    });
    json(response, 200, { ok: true });
  }

  async function send(request, response, projectId, account) {
    if (!ready) throw new HttpError(503, 'Configura Gmail en el panel de correo.');
    const body = await readJson(request);
    const id = identifier(body.id);
    const subject = text(body.subject, 150, 'asunto', true);
    const message = text(body.message, 5000, 'mensaje', true);
    const recipient = emailAddress(body.recipient);
    if (!recipient || /[\r\n]/.test(subject)) throw new HttpError(400, 'Revisa el destinatario y el asunto.');
    const [project, mailbox] = await Promise.all([
      crm.findProject(db, projectId), db.query('SELECT sender, refresh_token_enc FROM ars.gmail_connection'),
    ]);
    if (project.archived || !project.client_email || project.client_email !== recipient) {
      throw new HttpError(409, 'El correo o el estado del proyecto cambió. Vuelve a abrir el mensaje.');
    }
    const connection = mailbox.rows[0];
    if (!connection) throw new HttpError(409, 'Conecta una cuenta de Gmail antes de enviar.');
    const claimed = await db.query(`
      INSERT INTO ars.gmail_deliveries (id, project_id, recipient, subject, state)
      VALUES ($1,$2,$3,$4,'en_proceso') ON CONFLICT DO NOTHING RETURNING id
    `, [id, projectId, recipient, subject]);
    if (!claimed.rowCount) {
      const { rows: [existing] } = await db.query('SELECT state FROM ars.gmail_deliveries WHERE id=$1 AND project_id=$2', [id, projectId]);
      if (existing?.state === 'enviado') return json(response, 200, { ok: true });
      if (existing?.state === 'rechazado') throw new HttpError(409, 'El envío fue rechazado. Abre un mensaje nuevo si deseas volver a enviarlo.');
      throw new HttpError(409, 'Comprueba la carpeta Enviados antes de volver a intentar este mensaje.');
    }
    let raw, access;
    try {
      const client = google();
      client.setCredentials({ refresh_token: decrypt(connection.refresh_token_enc) });
      const token = await client.getAccessToken();
      access = token.token;
      if (!access) throw new Error('MissingAccessToken');
      const mime = await new MailComposer({
        from: connection.sender, to: recipient, subject, text: message,
      }).compile().build();
      raw = mime.toString('base64url');
    } catch {
      await db.query("UPDATE ars.gmail_deliveries SET state='rechazado' WHERE id=$1", [id]);
      throw new HttpError(502, 'Gmail no autorizó el envío. Revisa la conexión en Correo.');
    }
    let sent;
    try {
      const reply = await fetch(sendEndpoint, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
        headers: { Authorization: 'Bearer ' + access, 'Content-Type': 'application/json' },
        body: JSON.stringify({ raw }),
      });
      if (reply.status >= 500) throw new Error('UnconfirmedDelivery');
      if (reply.ok) {
        sent = await reply.json();
        if (!sent.id) throw new Error('MissingMessageId');
      }
    } catch {
      await db.query("UPDATE ars.gmail_deliveries SET state='por_verificar' WHERE id=$1", [id]);
      throw new HttpError(502, 'Gmail no confirmó el envío. Revisa la carpeta Enviados antes de repetirlo.');
    }
    if (!sent) {
      await db.query("UPDATE ars.gmail_deliveries SET state='rechazado' WHERE id=$1", [id]);
      throw new HttpError(502, 'Gmail rechazó el mensaje. Revisa la conexión y el destinatario.');
    }
    await transaction(db, async client => {
      await client.query("UPDATE ars.gmail_deliveries SET state='enviado', provider_id=$2 WHERE id=$1", [id, sent.id]);
      await crm.addActivity(client, projectId, account, 'correo', subject + ' · ' + recipient);
    });
    json(response, 200, { ok: true });
  }

  return { status, connect, callback, disconnect, send };
}

module.exports = { createMailer };
