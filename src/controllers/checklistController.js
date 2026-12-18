const { Op, literal } = require('sequelize');
const { Catatan, ChecklistItem } = require('../models');
const { ok, fail } = require('../utils/response');
const { isBlank, toId } = require('../utils/validate');
const { isUnlocked } = require('../utils/unlock');

const ITEM_FIELDS = ['id', 'teks', 'is_checked', 'urutan'];
const LOCKED_MSG = 'Catatan terkunci, verifikasi PIN terlebih dahulu';

function pick(item) {
  return { id: item.id, teks: item.teks, is_checked: item.is_checked, urutan: item.urutan };
}

function touchCatatan(catatanId) {
  return Catatan.update({ updated_at: literal('CURRENT_TIMESTAMP') }, { where: { id: catatanId } });
}

// Item hanya bisa diakses lewat catatan milik user (REQ-OTO-4)
async function findOwnedItem(userId, itemId) {
  return ChecklistItem.findOne({
    where: { id: itemId },
    include: [{ model: Catatan, attributes: ['id', 'is_locked', 'deleted_at'], where: { user_id: userId } }],
  });
}

function validateItem(body, partial) {
  const errors = {};
  if (!partial || body.teks !== undefined) {
    if (isBlank(body.teks)) errors.teks = 'Teks item wajib diisi';
    else if (body.teks.trim().length > 200) errors.teks = 'Teks item maksimal 200 karakter';
  }
  if (body.is_checked !== undefined && typeof body.is_checked !== 'boolean') {
    errors.is_checked = 'is_checked harus true atau false';
  }
  if (body.urutan !== undefined && !(Number.isInteger(body.urutan) && body.urutan >= 0)) {
    errors.urutan = 'Urutan harus bilangan bulat 0 atau lebih';
  }
  return errors;
}

// GET /api/catatan/:id/checklist?search=  (REQ-CHK-3, REQ-CHK-6)
async function list(req, res) {
  const catatanId = toId(req.params.id);
  if (!catatanId) return fail(res, 404, 'Catatan tidak ditemukan');
  const c = await Catatan.findOne({ where: { id: catatanId, user_id: req.user.id }, raw: true });
  if (!c) return fail(res, 404, 'Catatan tidak ditemukan');
  if (c.is_locked && !isUnlocked(req)) return fail(res, 400, LOCKED_MSG);

  const where = { catatan_id: catatanId };
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  if (search) where.teks = { [Op.iLike]: `%${search}%` };
  const rows = await ChecklistItem.findAll({
    attributes: ITEM_FIELDS,
    where,
    order: [['urutan', 'ASC'], ['id', 'ASC']],
    raw: true,
  });
  return ok(res, 'Daftar item checklist', rows);
}

// POST /api/catatan/:id/checklist  (REQ-CHK-1)
async function create(req, res) {
  const catatanId = toId(req.params.id);
  const body = req.body || {};
  if (!catatanId) return fail(res, 404, 'Catatan tidak ditemukan');
  const errors = validateItem(body, false);
  if (Object.keys(errors).length) return fail(res, 400, 'Data tidak valid', errors);

  const c = await Catatan.findOne({ where: { id: catatanId, user_id: req.user.id }, raw: true });
  if (!c || c.deleted_at) return fail(res, 404, 'Catatan tidak ditemukan');
  if (c.tipe !== 'checklist') return fail(res, 400, 'Item hanya bisa ditambahkan ke catatan bertipe checklist');
  if (c.is_locked && !isUnlocked(req)) return fail(res, 400, LOCKED_MSG);

  // item baru selalu di urutan paling bawah
  const maxUrutan = await ChecklistItem.max('urutan', { where: { catatan_id: catatanId } });
  const item = await ChecklistItem.create({
    catatan_id: catatanId,
    teks: body.teks.trim(),
    is_checked: body.is_checked === true,
    urutan: maxUrutan === null ? 0 : maxUrutan + 1,
  });
  await touchCatatan(catatanId);
  return ok(res, 'Item checklist ditambahkan', pick(item), 201);
}

// PUT /api/checklist/:id  (REQ-CHK-2, REQ-CHK-4, REQ-CHK-5)
async function update(req, res) {
  const id = toId(req.params.id);
  const body = req.body || {};
  if (!id) return fail(res, 404, 'Item checklist tidak ditemukan');
  const errors = validateItem(body, true);
  if (Object.keys(errors).length) return fail(res, 400, 'Data tidak valid', errors);
  if (body.teks === undefined && body.is_checked === undefined && body.urutan === undefined) {
    return fail(res, 400, 'Kirim minimal satu dari teks, is_checked, atau urutan');
  }

  const item = await findOwnedItem(req.user.id, id);
  if (!item || item.Catatan.deleted_at) return fail(res, 404, 'Item checklist tidak ditemukan');
  if (item.Catatan.is_locked && !isUnlocked(req)) return fail(res, 400, LOCKED_MSG);

  if (body.teks !== undefined) item.teks = body.teks.trim();
  if (body.is_checked !== undefined) item.is_checked = body.is_checked;
  if (body.urutan !== undefined) item.urutan = body.urutan;
  await item.save();
  await touchCatatan(item.catatan_id);
  return ok(res, 'Item checklist diperbarui', pick(item));
}

// DELETE /api/checklist/:id  (REQ-CHK-2)
async function remove(req, res) {
  const id = toId(req.params.id);
  if (!id) return fail(res, 404, 'Item checklist tidak ditemukan');
  const item = await findOwnedItem(req.user.id, id);
  if (!item || item.Catatan.deleted_at) return fail(res, 404, 'Item checklist tidak ditemukan');
  if (item.Catatan.is_locked && !isUnlocked(req)) return fail(res, 400, LOCKED_MSG);

  await item.destroy();
  await touchCatatan(item.catatan_id);
  return ok(res, 'Item checklist dihapus', { id });
}

module.exports = { list, create, update, remove };
