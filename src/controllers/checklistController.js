const { Op, literal } = require('sequelize');
const { Catatan, ChecklistItem } = require('../models');
const { ok, fail } = require('../utils/response');
const { isBlank, toId } = require('../utils/validate');
const { isUnlocked } = require('../utils/unlock');

const KOLOM = ['id', 'catatan_id', 'teks', 'is_checked', 'urutan'];
const PESAN_TERKUNCI = 'Catatan terkunci, verifikasi PIN terlebih dahulu';

function pick(item) {
  return {
    id: item.id,
    catatan_id: item.catatan_id,
    teks: item.teks,
    is_checked: item.is_checked,
    urutan: item.urutan,
  };
}

// Catatan milik user (REQ-OTO-4). Null jika tidak ada atau milik user lain.
function catatanMilik(userId, catatanId) {
  return Catatan.findOne({
    attributes: ['id', 'tipe', 'is_locked', 'deleted_at'],
    where: { id: catatanId, user_id: userId },
    raw: true,
  });
}

// Item beserta catatannya, hanya jika catatan milik user.
function itemMilik(userId, itemId) {
  return ChecklistItem.findOne({
    where: { id: itemId },
    include: [{ model: Catatan, attributes: ['is_locked', 'deleted_at'], where: { user_id: userId } }],
  });
}

function validasiTeks(teks) {
  if (isBlank(teks)) return 'Teks item wajib diisi';
  if (teks.trim().length > 200) return 'Teks item maksimal 200 karakter';
  return null;
}

function sentuhCatatan(catatanId) {
  return Catatan.update({ updated_at: literal('CURRENT_TIMESTAMP') }, { where: { id: catatanId } });
}

// GET /api/catatan/:id/checklist?search=  (REQ-CHK-3, REQ-CHK-6)
async function list(req, res) {
  const catatanId = toId(req.params.id);
  const c = catatanId && (await catatanMilik(req.user.id, catatanId));
  if (!c) return fail(res, 404, 'Catatan tidak ditemukan');
  if (c.is_locked && !isUnlocked(req, catatanId)) return fail(res, 400, PESAN_TERKUNCI);

  const where = { catatan_id: catatanId };
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  if (search) where.teks = { [Op.iLike]: `%${search}%` };
  const rows = await ChecklistItem.findAll({
    attributes: KOLOM,
    where,
    order: [['urutan', 'ASC'], ['id', 'ASC']],
    raw: true,
  });
  return ok(res, 'Daftar item checklist', rows);
}

// POST /api/catatan/:id/checklist  (REQ-CHK-1, REQ-CHK-2)
async function create(req, res) {
  const catatanId = toId(req.params.id);
  const c = catatanId && (await catatanMilik(req.user.id, catatanId));
  if (!c || c.deleted_at) return fail(res, 404, 'Catatan tidak ditemukan');
  if (c.tipe !== 'checklist') return fail(res, 400, 'Item hanya bisa ditambahkan pada catatan bertipe checklist');
  if (c.is_locked && !isUnlocked(req, catatanId)) return fail(res, 400, PESAN_TERKUNCI);

  const { teks } = req.body || {};
  const error = validasiTeks(teks);
  if (error) return fail(res, 400, 'Data tidak valid', { teks: error });

  // Item baru muncul di bagian bawah daftar
  const maxUrutan = await ChecklistItem.max('urutan', { where: { catatan_id: catatanId } });
  const item = await ChecklistItem.create({
    catatan_id: catatanId,
    teks: teks.trim(),
    urutan: maxUrutan === null ? 0 : maxUrutan + 1,
  });
  await sentuhCatatan(catatanId);
  return ok(res, 'Item ditambahkan', pick(item), 201);
}

// PUT /api/checklist/:id  (REQ-CHK-4): ubah teks, centang, atau urutan
async function update(req, res) {
  const id = toId(req.params.id);
  const item = id && (await itemMilik(req.user.id, id));
  if (!item || item.Catatan.deleted_at) return fail(res, 404, 'Item tidak ditemukan');
  if (item.Catatan.is_locked && !isUnlocked(req, item.catatan_id)) return fail(res, 400, PESAN_TERKUNCI);

  const { teks, is_checked: isChecked, urutan } = req.body || {};
  const errors = {};
  if (teks !== undefined) {
    const e = validasiTeks(teks);
    if (e) errors.teks = e;
  }
  if (isChecked !== undefined && typeof isChecked !== 'boolean') errors.is_checked = 'is_checked harus true atau false';
  if (urutan !== undefined && !(Number.isInteger(urutan) && urutan >= 0)) {
    errors.urutan = 'Urutan harus bilangan bulat 0 atau lebih';
  }
  if (teks === undefined && isChecked === undefined && urutan === undefined) {
    errors.teks = 'Kirim minimal salah satu: teks, is_checked, atau urutan';
  }
  if (Object.keys(errors).length) return fail(res, 400, 'Data tidak valid', errors);

  if (teks !== undefined && teks !== null) item.teks = teks.trim();
  if (isChecked !== undefined && isChecked !== null) item.is_checked = isChecked;
  if (urutan !== undefined && urutan !== null) item.urutan = urutan;
  await item.save();
  await sentuhCatatan(item.catatan_id);
  return ok(res, 'Item diperbarui', pick(item));
}

// DELETE /api/checklist/:id  (REQ-CHK-5)
async function remove(req, res) {
  const id = toId(req.params.id);
  const item = id && (await itemMilik(req.user.id, id));
  if (!item || item.Catatan.deleted_at) return fail(res, 404, 'Item tidak ditemukan');
  if (item.Catatan.is_locked && !isUnlocked(req, item.catatan_id)) return fail(res, 400, PESAN_TERKUNCI);
  await ChecklistItem.destroy({ where: { id } });
  await sentuhCatatan(item.catatan_id);
  return ok(res, 'Item dihapus', { id });
}

module.exports = { list, create, update, remove };
