// Tests de regresión de la API — runner nativo de Node (sin dependencias).
// Cubren los fixes P0: JWT con caducidad, validación de registro/login,
// tokens inválidos, mass-assignment en PUT y CORS restringido.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

const PORT = process.env.TEST_PORT || 3457;
const BASE = `http://127.0.0.1:${PORT}`;
const TEST_ORIGIN = 'http://localhost:8080';

let server;
let dataDir;
let token;
let userId;

function decodeJwt(t) {
  return JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString('utf8'));
}

async function api(pathname, { method = 'GET', body, headers = {} } = {}) {
  const res = await fetch(`${BASE}${pathname}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try { json = await res.json(); } catch { /* respuestas sin body */ }
  return { status: res.status, json, headers: res.headers };
}

before(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'z2-agenda-test-'));
  server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: {
      ...process.env,
      PORT: String(PORT),
      DATA_DIR: dataDir,
      JWT_SECRET: 'secreto-de-test-0123456789abcdef0123456789abcdef',
      NODE_ENV: 'production',
      CORS_ORIGIN: TEST_ORIGIN,
    },
    stdio: 'ignore',
  });

  // Esperar a que la API esté arriba (máx 10 s)
  const deadline = Date.now() + 10000;
  for (;;) {
    try {
      const res = await fetch(`${BASE}/api/categories`);
      if (res.ok) break;
    } catch { /* aún no escucha */ }
    if (Date.now() > deadline) throw new Error('El servidor de test no arrancó');
    await new Promise((r) => setTimeout(r, 150));
  }
});

after(() => {
  server?.kill('SIGTERM');
  fs.rmSync(dataDir, { recursive: true, force: true });
});

test('register: rechaza password ausente o corto con 400 (antes 500)', async () => {
  const a = await api('/api/auth/register', { method: 'POST', body: { username: 'sinpass' } });
  assert.equal(a.status, 400);

  const b = await api('/api/auth/register', { method: 'POST', body: { username: 'corto', password: '12' } });
  assert.equal(b.status, 400);
});

test('register + login devuelven JWT con caducidad de 7 días', async () => {
  const username = `user_${Date.now()}`;
  const reg = await api('/api/auth/register', {
    method: 'POST',
    body: { username, password: 'secreta123', email: `${username}@test.es` },
  });
  assert.equal(reg.status, 201);
  assert.ok(reg.json.token, 'debe devolver token');

  const payload = decodeJwt(reg.json.token);
  assert.equal(payload.exp - payload.iat, 7 * 24 * 60 * 60, 'exp - iat = 7 días');
  userId = reg.json.user.id;
  token = reg.json.token;

  const bad = await api('/api/auth/login', { method: 'POST', body: { username, password: 'mala' } });
  assert.equal(bad.status, 400);

  const ok = await api('/api/auth/login', { method: 'POST', body: { username, password: 'secreta123' } });
  assert.equal(ok.status, 200);
  assert.ok(ok.json.token);
});

test('endpoints protegidos: 401 sin token y 403 con token inválido', async () => {
  const sin = await api('/api/events');
  assert.equal(sin.status, 401);

  const invalido = await api('/api/events', { headers: { Authorization: 'Bearer token-falso' } });
  assert.equal(invalido.status, 403);
});

test('CRUD de eventos del usuario autenticado', async () => {
  const auth = { Authorization: `Bearer ${token}` };

  const create = await api('/api/events', {
    method: 'POST',
    headers: auth,
    body: { title: 'Cita de prueba', date: '2026-12-25', category: 'personal' },
  });
  assert.equal(create.status, 201);
  assert.equal(create.json.userId, userId);
  const id = create.json.id;

  const list = await api('/api/events', { headers: auth });
  assert.equal(list.status, 200);
  assert.ok(list.json.some((e) => e.id === id), 'el evento creado debe aparecer en la lista');

  const del = await api(`/api/events/${id}`, { method: 'DELETE', headers: auth });
  assert.equal(del.status, 200);

  const del2 = await api(`/api/events/${id}`, { method: 'DELETE', headers: auth });
  assert.equal(del2.status, 404, 'doble delete → 404');
});

test('mass-assignment: un PUT no puede sobrescribir id/userId/createdAt', async () => {
  const auth = { Authorization: `Bearer ${token}` };
  const create = await api('/api/events', {
    method: 'POST',
    headers: auth,
    body: { title: 'Original', date: '2026-12-26' },
  });
  const id = create.json.id;
  const originalCreatedAt = create.json.createdAt;

  const put = await api(`/api/events/${id}`, {
    method: 'PUT',
    headers: auth,
    body: {
      title: 'Actualizado',
      userId: 'atacante',
      id: '666',
      createdAt: '2020-01-01T00:00:00.000Z',
      priority: 'high',
    },
  });
  assert.equal(put.status, 200);
  assert.equal(put.json.title, 'Actualizado', 'campo legítimo sí se actualiza');
  assert.equal(put.json.priority, 'high');
  assert.equal(put.json.userId, userId, 'userId no debe cambiar');
  assert.equal(put.json.id, id, 'id no debe cambiar');
  assert.equal(put.json.createdAt, originalCreatedAt, 'createdAt no debe cambiar');
});

test('CORS: solo el origen configurado recibe la cabecera', async () => {
  const permitido = await api('/api/categories', { headers: { Origin: TEST_ORIGIN } });
  assert.equal(permitido.headers.get('access-control-allow-origin'), TEST_ORIGIN);

  const denegado = await api('/api/categories', { headers: { Origin: 'https://evil.example' } });
  assert.equal(denegado.headers.get('access-control-allow-origin'), null, 'origen ajeno sin cabecera');
});

test('GET /api/categories devuelve las 8 categorías', async () => {
  const res = await api('/api/categories');
  assert.equal(res.status, 200);
  assert.equal(res.json.length, 8);
  assert.ok(res.json.every((c) => c.id && c.name && c.color));
});
