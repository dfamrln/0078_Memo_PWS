// Tes integrasi seluruh fitur dengan database PostgreSQL sungguhan.
// Jalankan dengan database KOSONG khusus tes, karena tabelnya dihapus dan dibuat ulang:
//   TEST_DATABASE_URL=postgresql://postgres:pass@localhost:5432/memo_test DB_SSL=false npm test
// Tanpa TEST_DATABASE_URL tes ini dilewati.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const DB_URL = process.env.TEST_DATABASE_URL;
const opts = { skip: !DB_URL && 'TEST_DATABASE_URL belum diisi', concurrency: false };

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = DB_URL || process.env.DATABASE_URL;
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test-access';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh';

test.describe('Memo API dengan database', opts, () => {
  let app;
  let server;
  let base;
  let sequelize;
  const tok = {};

  async function call(method, url, body, { token, unlock } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (unlock) headers['X-Unlock-Token'] = unlock;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const r = await fetch(base + url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, body: await r.json() };
  }

  test.before(async () => {
    app = require('../src/app');
    ({ sequelize } = require('../src/models'));
    const tables = ['refresh_tokens', 'template_catatan', 'pengingat', 'checklist_item', 'catatan_label', 'label', 'catatan', 'users'];
    await sequelize.query(`DROP TABLE IF EXISTS ${tables.join(', ')} CASCADE`);
    await sequelize.query(fs.readFileSync(path.join(__dirname, '..', 'database', 'schema.sql'), 'utf8'));
    server = app.listen(0, '127.0.0.1');
    await new Promise((r) => server.once('listening', r));
    base = `http://127.0.0.1:${server.address().port}`;

    for (const [key, email] of [['a', 'a@mail.com'], ['b', 'b@mail.com']]) {
      await call('POST', '/api/auth/register', { nama: key.toUpperCase(), email, password: 'rahasia123' });
      const login = await call('POST', '/api/auth/login', { email, password: 'rahasia123' });
      tok[key] = login.body.data.accessToken;
      tok[`${key}Refresh`] = login.body.data.refreshToken;
    }
  });

  test.after(async () => {
    if (server) await new Promise((r) => server.close(r));
    if (sequelize) await sequelize.close();
  });

  test('autentikasi: register, login, refresh, me, logout', async () => {
    let r = await call('POST', '/api/auth/register', { nama: '', email: 'x', password: '1' });
    assert.equal(r.status, 400);
    assert.deepEqual(Object.keys(r.body.data).sort(), ['email', 'nama', 'password']);
    r = await call('POST', '/api/auth/register', { nama: 'A', email: 'A@MAIL.com', password: 'rahasia123' });
    assert.equal(r.status, 409);
    r = await call('POST', '/api/auth/login', { email: 'a@mail.com', password: 'salah12345' });
    assert.equal(r.status, 401);
    r = await call('GET', '/api/auth/me', undefined, { token: tok.a });
    assert.equal(r.body.data.hasPin, false);
    assert.equal(r.body.data.role, 'user');
    r = await call('POST', '/api/auth/refresh', { refreshToken: tok.aRefresh });
    assert.equal(r.status, 200);
    assert.ok(r.body.data.accessToken);
  });

  test('label: CRUDS dan nama unik tanpa membedakan huruf', async () => {
    let r = await call('POST', '/api/label', { nama: 'Kuliah', warna: '#2196F3' }, { token: tok.a });
    assert.equal(r.status, 201);
    r = await call('POST', '/api/label', { nama: 'KULIAH' }, { token: tok.a });
    assert.equal(r.status, 409);
    r = await call('GET', '/api/label?search=kul', undefined, { token: tok.a });
    assert.equal(r.body.data.length, 1);
    assert.equal(r.body.data[0].jumlah_catatan, 0);
    r = await call('PUT', '/api/label/1', { nama: 'Kampus' }, { token: tok.b });
    assert.equal(r.status, 404, 'label milik orang lain dijawab 404');
  });

  test('catatan: buat, cari, status, sampah, hapus permanen', async () => {
    let r = await call('POST', '/api/catatan', {
      judul: 'Belanja', tipe: 'checklist', label_ids: [1], checklist: [{ teks: 'Kopi' }, { teks: 'Gula' }],
    }, { token: tok.a });
    assert.equal(r.status, 201);
    const id = r.body.data.id;
    r = await call('GET', '/api/catatan?search=kopi', undefined, { token: tok.a });
    assert.deepEqual(r.body.data.map((c) => c.id), [id]);
    assert.deepEqual(r.body.data[0].label, [{ id: 1, nama: 'Kuliah', warna: '#2196F3' }]);
    r = await call('GET', `/api/catatan/${id}`, undefined, { token: tok.b });
    assert.equal(r.status, 404);
    r = await call('DELETE', `/api/catatan/${id}`, undefined, { token: tok.a });
    assert.equal(r.status, 400, 'harus masuk Sampah dulu');
    r = await call('PATCH', `/api/catatan/${id}/status`, { aksi: 'sampah' }, { token: tok.a });
    assert.equal(r.status, 200);
    r = await call('GET', '/api/catatan?status=sampah', undefined, { token: tok.a });
    assert.equal(r.body.data.length, 1);
    r = await call('DELETE', `/api/catatan/${id}`, undefined, { token: tok.a });
    assert.equal(r.status, 200);
  });

  test('checklist: tambah, ubah, cari, hapus', async () => {
    const c = await call('POST', '/api/catatan', { judul: 'Daftar', tipe: 'checklist', checklist: [{ teks: 'Satu' }] }, { token: tok.a });
    const cid = c.body.data.id;
    let r = await call('POST', `/api/catatan/${cid}/checklist`, { teks: 'Dua' }, { token: tok.a });
    assert.equal(r.status, 201);
    assert.equal(r.body.data.urutan, 1);
    assert.equal(r.body.data.catatan_id, cid);
    const itemId = r.body.data.id;
    r = await call('PUT', `/api/checklist/${itemId}`, { is_checked: true }, { token: tok.a });
    assert.equal(r.body.data.is_checked, true);
    r = await call('GET', `/api/catatan/${cid}/checklist?search=dua`, undefined, { token: tok.a });
    assert.equal(r.body.data.length, 1);
    r = await call('GET', '/api/catatan', undefined, { token: tok.a });
    const ringkas = r.body.data.find((c) => c.id === cid);
    assert.deepEqual([ringkas.jumlah_item, ringkas.item_selesai], [2, 1], 'ringkasan "1 dari 2 selesai"');
    r = await call('PUT', `/api/checklist/${itemId}`, { teks: 'x' }, { token: tok.b });
    assert.equal(r.status, 404);
    const teks = await call('POST', '/api/catatan', { judul: 'Teks' }, { token: tok.a });
    r = await call('POST', `/api/catatan/${teks.body.data.id}/checklist`, { teks: 'x' }, { token: tok.a });
    assert.equal(r.status, 400, 'hanya catatan bertipe checklist');
    r = await call('DELETE', `/api/checklist/${itemId}`, undefined, { token: tok.a });
    assert.equal(r.status, 200);
  });

  test('pengingat: waktu tidak boleh lampau, cari, ubah, hapus', async () => {
    const c = await call('POST', '/api/catatan', { judul: 'Kuliah PWS' }, { token: tok.a });
    const cid = c.body.data.id;
    let r = await call('POST', '/api/pengingat', { catatan_id: cid, waktu_pengingat: '2000-01-01T00:00:00Z' }, { token: tok.a });
    assert.equal(r.status, 400);
    const besok = new Date(Date.now() + 86400000).toISOString();
    r = await call('POST', '/api/pengingat', { catatan_id: cid, waktu_pengingat: besok, keterangan: 'Demo' }, { token: tok.a });
    assert.equal(r.status, 201);
    assert.equal(r.body.data.judul_catatan, 'Kuliah PWS');
    const pid = r.body.data.id;
    r = await call('POST', '/api/pengingat', { catatan_id: cid, waktu_pengingat: besok }, { token: tok.b });
    assert.equal(r.status, 400, 'catatan orang lain');
    r = await call('GET', '/api/pengingat?search=demo', undefined, { token: tok.a });
    assert.equal(r.body.data.length, 1);
    r = await call('PUT', `/api/pengingat/${pid}`, { is_active: false }, { token: tok.a });
    assert.equal(r.body.data.is_active, false);
    r = await call('DELETE', `/api/pengingat/${pid}`, undefined, { token: tok.a });
    assert.equal(r.status, 200);
  });

  test('PIN: buat, kunci catatan, verifikasi, ubah, reset', async () => {
    const c = await call('POST', '/api/catatan', { judul: 'Rahasia', isi: 'isi rahasia' }, { token: tok.a });
    const cid = c.body.data.id;
    let r = await call('POST', '/api/pin', { pin: '12ab' }, { token: tok.a });
    assert.equal(r.status, 400);
    r = await call('POST', '/api/pin', { pin: '1234' }, { token: tok.a });
    assert.equal(r.status, 201, 'membuat PIN dijawab 201');
    r = await call('PATCH', `/api/catatan/${cid}/status`, { aksi: 'kunci' }, { token: tok.a });
    assert.equal(r.status, 200);
    r = await call('GET', `/api/catatan/${cid}`, undefined, { token: tok.a });
    assert.equal(r.body.data.terkunci, true);
    assert.equal(r.body.data.isi, null);
    r = await call('POST', '/api/pin/verify', { pin: '1234' }, { token: tok.a });
    assert.equal(r.status, 400, 'catatan_id wajib');
    r = await call('POST', '/api/pin/verify', { pin: '0000', catatan_id: cid }, { token: tok.a });
    assert.equal(r.status, 400, 'PIN salah dijawab 400, bukan 401');
    assert.deepEqual(r.body.data, { pin: 'PIN salah' });
    r = await call('POST', '/api/pin/verify', { pin: '1234', catatan_id: cid }, { token: tok.a });
    const unlock = r.body.data.unlockToken;
    r = await call('GET', `/api/catatan/${cid}`, undefined, { token: tok.a, unlock });
    assert.equal(r.body.data.isi, 'isi rahasia');

    // token hanya berlaku untuk catatan yang diverifikasi
    const lain = await call('POST', '/api/catatan', { judul: 'Rahasia 2', isi: 'lain', is_locked: true }, { token: tok.a });
    r = await call('GET', `/api/catatan/${lain.body.data.id}`, undefined, { token: tok.a, unlock });
    assert.equal(r.body.data.terkunci, true, 'token catatan A tidak membuka catatan B');
    r = await call('GET', '/api/catatan', undefined, { token: tok.a });
    const ringkas = r.body.data.find((c) => c.id === cid);
    assert.equal(ringkas.jumlah_item, null, 'ringkasan checklist disembunyikan untuk catatan terkunci');
    r = await call('GET', `/api/catatan/${cid}`, undefined, { token: tok.b, unlock });
    assert.equal(r.status, 404);
    r = await call('POST', '/api/pin', { pin_lama: '1234', pin: '567890' }, { token: tok.a });
    assert.equal(r.body.message, 'PIN berhasil diubah');
    r = await call('POST', '/api/pin/reset', { password: 'rahasia123' }, { token: tok.a });
    assert.equal(r.body.data.hasPin, false);
  });

  test('template: CRUDS dan nama unik', async () => {
    let r = await call('POST', '/api/template', { nama_template: 'Rapat', isi_default: 'Agenda' }, { token: tok.a });
    assert.equal(r.status, 201);
    const id = r.body.data.id;
    r = await call('POST', '/api/template', { nama_template: 'rapat' }, { token: tok.a });
    assert.equal(r.status, 409);
    r = await call('GET', '/api/template?search=agenda', undefined, { token: tok.a });
    assert.equal(r.body.data.length, 1);
    r = await call('PUT', `/api/template/${id}`, { nama_template: 'Rapat Mingguan' }, { token: tok.a });
    assert.equal(r.body.data.isi_default, 'Agenda', 'isian yang tidak dikirim tetap');
    r = await call('GET', `/api/template/${id}`, undefined, { token: tok.b });
    assert.equal(r.status, 404);
    r = await call('DELETE', `/api/template/${id}`, undefined, { token: tok.a });
    assert.equal(r.status, 200);
  });
});
