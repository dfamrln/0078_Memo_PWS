// Smoke test dokumentasi dan proteksi endpoint, tanpa database.
const assert = require('node:assert/strict');
const test = require('node:test');

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test-access';
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const openapi = require('../src/docs/openapi');

// Prefix tiap file route sesuai app.js
const ROUTES = {
  '/auth': require('../src/routes/authRoutes'),
  '/catatan': require('../src/routes/catatanRoutes'),
  '/label': require('../src/routes/labelRoutes'),
  '/checklist': require('../src/routes/checklistRoutes'),
  '/pengingat': require('../src/routes/pengingatRoutes'),
  '/pin': require('../src/routes/pinRoutes'),
  '/template': require('../src/routes/templateRoutes'),
  '/chat': require('../src/routes/chatRoutes'),
};

function routerOperations() {
  const ops = ['get /health'];
  for (const [prefix, router] of Object.entries(ROUTES)) {
    for (const layer of router.stack) {
      if (!layer.route) continue;
      const path = (prefix + (layer.route.path === '/' ? '' : layer.route.path)).replace(/:(\w+)/g, '{$1}');
      for (const m of Object.keys(layer.route.methods)) ops.push(`${m} ${path}`);
    }
  }
  return ops.sort();
}

function documentedOperations() {
  return Object.entries(openapi.paths)
    .flatMap(([p, ops]) => Object.keys(ops).filter((m) => m !== 'parameters').map((m) => `${m} ${p}`))
    .sort();
}

async function withServer(fn) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  try {
    await fn(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((r) => server.close(r));
  }
}

test('setiap route terdokumentasi di OpenAPI dan sebaliknya', () => {
  assert.deepEqual(documentedOperations(), routerOperations());
  assert.equal(documentedOperations().length, 33);
});

test('semua $ref mengarah ke schema yang ada', () => {
  const visit = (v) => {
    if (!v || typeof v !== 'object') return;
    if (v.$ref) assert.ok(openapi.components.schemas[v.$ref.split('/').pop()], v.$ref);
    Object.values(v).forEach(visit);
  };
  visit(openapi.paths);
});

test('endpoint publik tanpa security, endpoint lain wajib bearerAuth', () => {
  const publik = ['/health', '/auth/register', '/auth/login', '/auth/refresh'];
  for (const [path, ops] of Object.entries(openapi.paths)) {
    for (const [m, o] of Object.entries(ops)) {
      if (m === 'parameters') continue;
      if (publik.includes(path)) assert.deepEqual(o.security, [], path);
      else assert.ok(o.security.every((s) => 'bearerAuth' in s), `${m} ${path}`);
    }
  }
});

test('Swagger UI, OpenAPI JSON, 401 tanpa token, 403 role lain, 404 endpoint', async () => {
  await withServer(async (base) => {
    const halamanChat = await fetch(base + '/chat.html');
    assert.equal(halamanChat.status, 200);
    assert.match(await halamanChat.text(), /Asisten Memo/);

    const docs = await fetch(base + '/api-docs');
    assert.equal(docs.status, 200);
    assert.match(await docs.text(), /SwaggerUIBundle/);

    const spec = await fetch(base + '/openapi.json');
    assert.equal(spec.status, 200);
    assert.equal((await spec.json()).openapi, '3.0.3');

    for (const path of ['/api/catatan', '/api/label', '/api/pengingat', '/api/template', '/api/auth/me']) {
      const r = await fetch(base + path);
      assert.equal(r.status, 401, path);
      assert.deepEqual(await r.json(), { success: false, message: 'Silakan login terlebih dahulu', data: null });
    }

    const adminToken = jwt.sign({ sub: 1, role: 'admin' }, process.env.JWT_ACCESS_SECRET);
    const forbidden = await fetch(base + '/api/label', { headers: { Authorization: `Bearer ${adminToken}` } });
    assert.equal(forbidden.status, 403);

    const missing = await fetch(base + '/api/tidak-ada');
    assert.equal(missing.status, 404);
    assert.equal((await missing.json()).message, 'Endpoint tidak ditemukan');
  });
});
