const { Op, fn, col, where: sqlWhere } = require('sequelize');
const { TemplateCatatan } = require('../models');
const { ok, fail } = require('../utils/response');
const { isBlank, isHexColor, toId } = require('../utils/validate');

const FIELDS = ['id', 'nama_template', 'judul_default', 'isi_default', 'warna'];

function pick(t) {
  return {
    id: t.id,
    nama_template: t.nama_template,
    judul_default: t.judul_default,
    isi_default: t.isi_default,
    warna: t.warna,
  };
}

function validateTemplate(body) {
  const errors = {};
  if (isBlank(body.nama_template)) errors.nama_template = 'Nama template wajib diisi';
  else if (body.nama_template.trim().length > 50) errors.nama_template = 'Nama template maksimal 50 karakter';
  if (body.judul_default !== undefined && body.judul_default !== null) {
    if (typeof body.judul_default !== 'string') errors.judul_default = 'Judul bawaan harus berupa teks';
    else if (body.judul_default.trim().length > 100) errors.judul_default = 'Judul bawaan maksimal 100 karakter';
  }
  if (body.isi_default !== undefined && body.isi_default !== null) {
    if (typeof body.isi_default !== 'string') errors.isi_default = 'Isi bawaan harus berupa teks';
    else if (body.isi_default.length > 5000) errors.isi_default = 'Isi bawaan maksimal 5.000 karakter';
  }
  if (body.warna !== undefined && !isHexColor(body.warna)) errors.warna = 'Warna harus kode HEX, contoh #FFFFFF';
  return errors;
}

// Nama template unik per user tanpa membedakan huruf besar/kecil
async function namaDipakai(userId, nama, exceptId = 0) {
  const found = await TemplateCatatan.findOne({
    attributes: ['id'],
    where: {
      user_id: userId,
      id: { [Op.ne]: exceptId },
      [Op.and]: sqlWhere(fn('LOWER', col('nama_template')), nama.trim().toLowerCase()),
    },
  });
  return found !== null;
}

const optionalText = (v) => (typeof v === 'string' ? v.trim() || null : v);

// GET /api/template?search=  (REQ-TPL-3, REQ-TPL-7)
async function list(req, res) {
  const where = { user_id: req.user.id };
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  if (search) {
    where[Op.or] = [
      { nama_template: { [Op.iLike]: `%${search}%` } },
      { isi_default: { [Op.iLike]: `%${search}%` } },
    ];
  }
  const rows = await TemplateCatatan.findAll({
    attributes: FIELDS,
    where,
    order: [['nama_template', 'ASC']],
    raw: true,
  });
  return ok(res, 'Daftar template', rows);
}

// GET /api/template/:id  (REQ-TPL-4)
async function detail(req, res) {
  const id = toId(req.params.id);
  if (!id) return fail(res, 404, 'Template tidak ditemukan');
  const t = await TemplateCatatan.findOne({ attributes: FIELDS, where: { id, user_id: req.user.id }, raw: true });
  if (!t) return fail(res, 404, 'Template tidak ditemukan');
  return ok(res, 'Detail template', t);
}

// POST /api/template  (REQ-TPL-1, REQ-TPL-2)
async function create(req, res) {
  const body = req.body || {};
  const errors = validateTemplate(body);
  if (Object.keys(errors).length) return fail(res, 400, 'Data tidak valid', errors);
  if (await namaDipakai(req.user.id, body.nama_template)) {
    return fail(res, 409, 'Nama template sudah dipakai', { nama_template: 'Nama template sudah dipakai' });
  }
  const t = await TemplateCatatan.create({
    user_id: req.user.id,
    nama_template: body.nama_template.trim(),
    judul_default: optionalText(body.judul_default) ?? null,
    isi_default: body.isi_default ?? null,
    warna: body.warna ?? '#FFFFFF',
  });
  return ok(res, 'Template berhasil dibuat', pick(t), 201);
}

// PUT /api/template/:id  (REQ-TPL-5)
async function update(req, res) {
  const id = toId(req.params.id);
  const body = req.body || {};
  if (!id) return fail(res, 404, 'Template tidak ditemukan');
  const errors = validateTemplate(body);
  if (Object.keys(errors).length) return fail(res, 400, 'Data tidak valid', errors);
  const t = await TemplateCatatan.findOne({ where: { id, user_id: req.user.id } });
  if (!t) return fail(res, 404, 'Template tidak ditemukan');
  if (await namaDipakai(req.user.id, body.nama_template, id)) {
    return fail(res, 409, 'Nama template sudah dipakai', { nama_template: 'Nama template sudah dipakai' });
  }
  // field yang tidak dikirim tetap; null berarti dikosongkan
  t.nama_template = body.nama_template.trim();
  if (body.judul_default !== undefined) t.judul_default = optionalText(body.judul_default);
  if (body.isi_default !== undefined) t.isi_default = body.isi_default;
  if (body.warna !== undefined) t.warna = body.warna;
  await t.save();
  return ok(res, 'Template berhasil diperbarui', pick(t));
}

// DELETE /api/template/:id  (REQ-TPL-6) catatan hasil template tidak terpengaruh
async function remove(req, res) {
  const id = toId(req.params.id);
  if (!id) return fail(res, 404, 'Template tidak ditemukan');
  const deleted = await TemplateCatatan.destroy({ where: { id, user_id: req.user.id } });
  if (!deleted) return fail(res, 404, 'Template tidak ditemukan');
  return ok(res, 'Template dihapus', { id });
}

module.exports = { list, detail, create, update, remove };
