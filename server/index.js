'use strict';

const http = require('node:http');
const { createReadStream } = require('node:fs');
const { readFile, stat } = require('node:fs/promises');
const { join, extname } = require('node:path');
const { Pool } = require('pg');
const { HttpError, json } = require('./http');
const { createAuth } = require('./auth');
const { createCrm } = require('./crm');
const { createMailer } = require('./gmail');
const { renderHome, pageOrigin, mirrorOrigin } = require('./public');

const root = join(__dirname, '..');
const assetTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};
const policy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
].join('; ');
const sourceSiteUrl = 'https://ars-quaerendi.onrender.com/';

function makeApp(db, options = {}) {
  const { production = false, setupToken = '', demo = false, publicUrl = '' } = options;
  const auth = createAuth(db, { secure: production, setupToken, demo });
  const crm = createCrm(db);
  const gmail = createMailer(db, crm, auth, { publicUrl, ...options.gmail });

  function checkOrigin(request) {
    const expected = pageOrigin(publicUrl) || 'http://' + request.headers.host;
    if (request.headers.origin !== expected) throw new HttpError(403, 'Abre el panel desde su dirección oficial.');
  }

  async function api(request, response, url) {
    const { pathname, searchParams } = url;
    const method = request.method;
    if (pathname === '/api/services' && method === 'GET') {
      if (request.headers.origin === mirrorOrigin) response.setHeader('Access-Control-Allow-Origin', mirrorOrigin);
      response.setHeader('Vary', 'Origin');
      return json(response, 200, { services: await crm.catalog() });
    }
    if (!pathname.startsWith('/api/admin/')) throw new HttpError(404, 'Recurso no encontrado.');
    response.setHeader('X-Robots-Tag', 'noindex, nofollow');
    if (method !== 'GET') checkOrigin(request);
    if (pathname === '/api/admin/session' && method === 'GET') return auth.state(request, response);
    if (pathname === '/api/admin/setup' && method === 'POST') return auth.setup(request, response);
    if (pathname === '/api/admin/login' && method === 'POST') return auth.login(request, response);
    if (pathname === '/api/admin/logout' && method === 'POST') return auth.logout(request, response);

    const account = await auth.getSession(request);
    if (!account) throw new HttpError(401, 'Inicia sesión para continuar.');
    if (pathname === '/api/admin/profile' && method === 'PUT') return auth.profile(request, response, account);
    if (account.must_change) throw new HttpError(403, 'Cambia tu contraseña temporal en Mi perfil.');
    const manager = account.role === 'admin';
    const restricted = pathname.startsWith('/api/admin/team') || pathname.startsWith('/api/admin/gmail') ||
      (pathname.startsWith('/api/admin/services') && method !== 'GET') || pathname.endsWith('/email');
    if (!manager && restricted) throw new HttpError(403, 'Esta acción está reservada para la administración.');
    if (pathname === '/api/admin/overview' && method === 'GET') return crm.overview(response);
    if (pathname === '/api/admin/assignees' && method === 'GET') return crm.teamDirectory(response);
    if (pathname === '/api/admin/team' && method === 'GET') return auth.listMembers(response);
    if (pathname === '/api/admin/team' && method === 'POST') return auth.saveMember(request, response);
    const member = /^\/api\/admin\/team\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/.exec(pathname);
    if (member && method === 'PUT') return auth.saveMember(request, response, member[1]);
    if (pathname === '/api/admin/gmail' && method === 'GET') return gmail.status(response);
    if (pathname === '/api/admin/gmail/connect' && method === 'POST') return gmail.connect(request, response);
    if (pathname === '/api/admin/gmail/disconnect' && method === 'POST') return gmail.disconnect(request, response);
    if (pathname === '/api/admin/gmail/callback' && method === 'GET') return gmail.callback(request, response, searchParams);
    if (pathname === '/api/admin/services' && method === 'GET') return crm.listServices(response);
    if (pathname === '/api/admin/services' && method === 'POST') return crm.saveService(request, response);
    if (pathname === '/api/admin/projects' && method === 'GET') return crm.listProjects(response, searchParams, account);
    if (pathname === '/api/admin/projects' && method === 'POST') return crm.saveProject(request, response, null, account);
    const service = /^\/api\/admin\/services\/([a-z][a-z0-9_-]{1,63})$/.exec(pathname);
    if (service && method === 'PUT') return crm.saveService(request, response, service[1]);
    const project = /^\/api\/admin\/projects\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:\/(archive|notes|email))?$/.exec(pathname);
    if (project) {
      const [, id, action] = project;
      if (!action && method === 'GET') return crm.showProject(response, id);
      if (!action && method === 'PUT') return crm.saveProject(request, response, id, account);
      if (action === 'archive' && method === 'PUT') return crm.archiveProject(request, response, id, account);
      if (action === 'notes' && method === 'POST') return crm.noteProject(request, response, id, account);
      if (action === 'email' && method === 'POST') return gmail.send(request, response, id, account);
    }
    throw new HttpError(404, 'Recurso no encontrado.');
  }

  async function sendPage(request, response, path) {
    const url = (pageOrigin(publicUrl) || sourceSiteUrl.slice(0, -1)) + '/';
    const file = join(root, path);
    const contents = await readFile(file, 'utf8');
    const withDomain = contents.replaceAll(sourceSiteUrl, url);
    const body = path === 'index.html' ? renderHome(
      withDomain.replace('href="' + url + 'panel/"', 'href="panel/"'), await crm.catalog()
    ) : withDomain;
    response.writeHead(200, { 'Content-Type': assetTypes[extname(file)] });
    response.end(request.method === 'HEAD' ? undefined : body);
  }

  async function handle(request, response) {
    response.setHeader('Content-Security-Policy', policy);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.setHeader('Cache-Control', 'no-store');
    if (production) response.setHeader('Strict-Transport-Security', 'max-age=31536000');
    const url = new URL(request.url, 'http://localhost');
    const path = url.pathname;
    if (path.startsWith('/api/')) return api(request, response, url);
    if (!['GET', 'HEAD'].includes(request.method)) throw new HttpError(405, 'Método no permitido.');
    if (path === '/healthz') {
      await db.query('SELECT 1 FROM ars.members LEFT JOIN ars.gmail_connection ON true LIMIT 1');
      return json(response, 200, { ok: true, version: '1.1.0' });
    }
    if (path === '/' || path === '/index.html') return sendPage(request, response, 'index.html');
    if (path === '/robots.txt' || path === '/sitemap.xml') return sendPage(request, response, path.slice(1));

    if (path === '/panel') {
      response.writeHead(308, { Location: '/panel/' });
      return response.end();
    }
    const inPanel = /^\/panel\/(?:index\.html|admin\.(?:js|css))?$/.test(path);
    const publicAsset = /^\/assets\/(?:img\/|fonts\/)?[a-zA-Z0-9_.-]+\.(?:js|css|png|webp|woff2?|txt)$/.test(path);
    if (!inPanel && !publicAsset) throw new HttpError(404, 'Página no encontrada.');
    if (inPanel) response.setHeader('X-Robots-Tag', 'noindex, nofollow');
    if (publicAsset) response.setHeader('Cache-Control', 'public, max-age=86400');
    const file = join(root, path === '/panel/' ? 'panel/index.html' : path.slice(1));
    let details;
    try {
      details = await stat(file);
    } catch (error) {
      if (error.code === 'ENOENT') throw new HttpError(404, 'Archivo no encontrado.');
      throw error;
    }
    response.writeHead(200, { 'Content-Type': assetTypes[extname(file)], 'Content-Length': details.size });
    if (request.method === 'HEAD') return response.end();
    createReadStream(file).on('error', () => response.destroy()).pipe(response);
  }

  const server = http.createServer((request, response) => {
    handle(request, response).catch(error => {
      if (response.headersSent || response.destroyed) return response.destroy();
      if (error instanceof HttpError) return json(response, error.status, { error: error.message });
      console.error('Solicitud no completada:', error.code || error.name);
      json(response, 503, { error: 'El servicio no está disponible en este momento.' });
    });
  });
  return { server, seedDemo: () => auth.seedDemo() };
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  const production = process.env.NODE_ENV === 'production' || process.env.RENDER === 'true';
  const publicUrl = process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '';
  const setupToken = process.env.ADMIN_SETUP_TOKEN || '';
  const demo = !production && process.env.LOCAL_DEMO_ADMIN === 'true';
  if (!connectionString) throw new Error('Configura DATABASE_URL antes de iniciar.');
  if (production && !pageOrigin(publicUrl)?.startsWith('https://')) throw new Error('Configura la URL pública HTTPS.');
  if (setupToken && setupToken.length < 32) throw new Error('ADMIN_SETUP_TOKEN requiere al menos 32 caracteres.');
  if (demo && !['localhost', '127.0.0.1', '[::1]'].includes(new URL(connectionString).hostname)) {
    throw new Error('La cuenta de demostración solo se puede crear en una base local.');
  }
  const db = new Pool({ connectionString, max: 6, connectionTimeoutMillis: 10000, idleTimeoutMillis: 30000 });
  db.on('error', error => console.error('Conexión PostgreSQL:', error.code || error.name));
  const { server, seedDemo } = makeApp(db, {
    production, setupToken, demo, publicUrl,
    gmail: {
      clientId: process.env.GOOGLE_OAUTH_CLIENT_ID,
      clientSecret: process.env.GOOGLE_OAUTH_CLIENT_SECRET,
      tokenKey: process.env.GMAIL_TOKEN_KEY,
    },
  });
  await seedDemo();
  const port = Number(process.env.PORT || 3000);
  server.listen(port, production ? '0.0.0.0' : '127.0.0.1', () => console.log('Ars Quaerendi escucha en el puerto ' + port));
  process.once('SIGTERM', () => server.close(() => db.end()));
}

if (require.main === module) {
  main().catch(error => {
    console.error('No se pudo iniciar Ars Quaerendi.', error.code || error.message);
    process.exitCode = 1;
  });
}

module.exports = { makeApp };
