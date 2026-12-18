const { Op, col } = require('sequelize');
const { Catatan, Pengingat } = require('../models');
const { ok, fail } = require('../utils/response');
const { toId } = require('../utils/validate');

// Notifikasi dijadwalkan di HP (WorkManager); API hanya menyimpan data pengingat.
const ATTRIBUTES = [
  'id',
  'catatan_id',
  [col('Catatan.judul'), 'judul_catatan'],
  'waktu_pengingat',
  'keterangan',
  'is_active',
];

function parseWaktu(v) {
  if (typeof v !== 'string' || v.trim() === '') return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function validatePengingat(body, partial) {
  const errors = {};
  if (!partial && body.catatan_id === undefined) errors.catatan_id = 'Catatan wajib dipilih';
  else if (body.catatan_id !== undefined && !toId(body.catatan_id)) errors.catatan_id = 'catatan_id harus berupa id catatan';
  if (!partial || body.waktu_pengingat !== undefined) {
    const waktu = parseWaktu(body.waktu_pengingat);
    if (!waktu) errors.waktu_pengingat = 'Waktu pengingat wajib diisi dengan format ISO 8601';
    else if (waktu.getTime() <= Date.now()) errors.waktu_pengingat = 'Waktu pengingat tidak boleh di masa lalu';
  }
  if (body.keterangan !== undefined && body.keterangan !== null) {
    if (typeof body.keterangan !== 'string') errors.keterangan = 'Keterangan harus berupa teks';
    else if (body.keterangan.trim().length > 100) errors.keterangan = 'Keterangan maksimal 100 karakter';
  }
  if (body.is_active !== undefined && typeof body.is_active !== 'boolean') {
    errors.is_active = 'is_active harus true atau false';
  }
  return errors;
}

// Pengingat milik user = pengingat pada catatan milik user yang tidak di Sampah (REQ-OTO-4)
const ownedCatatan = (userId) => ({
  model: Catatan,
  attributes: [],
  where: { user_id: userId, deleted_at: null },
});

function findOne(userId, id) {
  return Pengingat.findOne({ attributes: ATTRIBUTES, where: { id }, include: [ownedCatatan(userId)], raw: true });
}

function trimKeterangan(v) {
  if (v === undefined) return undefined;
  if (v === null) return null;
  const t = v.trim();
  return t === '' ? null : t;
}

// GET /api/pengingat?search=  (REQ-REM-3, REQ-REM-6)
async function list(req, res) {
  const where = {};
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  if (search) {
    where[Op.or] = [
      { '$Catatan.judul$': { [Op.iLike]: `%${search}%` } },
      { keterangan: { [Op.iLike]: `%${search}%` } },
    ];
  }
  const rows = await Pengingat.findAll({
    attributes: ATTRIBUTES,
    where,
    include: [ownedCatatan(req.user.id)],
    order: [['waktu_pengingat', 'ASC'], ['id', 'ASC']],
    raw: true,
  });
  return ok(res, 'Daftar pengingat', rows);
}

// POST /api/pengingat  (REQ-REM-1, REQ-REM-2)
async function create(req, res) {
  const body = req.body || {};
  const errors = validatePengingat(body, false);
  if (Object.keys(errors).length) return fail(res, 400, 'Data tidak valid', errors);

  const catatan = await Catatan.findOne({
    attributes: ['id'],
    where: { id: toId(body.catatan_id), user_id: req.user.id, deleted_at: null },
  });
  if (!catatan) return fail(res, 400, 'Data tidak valid', { catatan_id: 'Catatan tidak ditemukan' });

  const p = await Pengingat.create({
    catatan_id: catatan.id,
    waktu_pengingat: parseWaktu(body.waktu_pengingat),
    keterangan: trimKeterangan(body.keterangan) ?? null,
    is_active: body.is_active ?? true,
  });
  return ok(res, 'Pengingat berhasil dibuat', await findOne(req.user.id, p.id), 201);
}

// PUT /api/pengingat/:id  (REQ-REM-4, REQ-REM-5)
async function update(req, res) {
  const id = toId(req.params.id);
  const body = req.body || {};
  if (!id) return fail(res, 404, 'Pengingat tidak ditemukan');
  const { catatan_id: ignored, ...changes } = body; // pengingat tidak bisa dipindah ke catatan lain
  const errors = validatePengingat(changes, true);
  if (Object.keys(errors).length) return fail(res, 400, 'Data tidak valid', errors);
  if (changes.waktu_pengingat === undefined && changes.keterangan === undefined && changes.is_active === undefined) {
    return fail(res, 400, 'Kirim minimal satu dari waktu_pengingat, keterangan, atau is_active');
  }

  if (!(await findOne(req.user.id, id))) return fail(res, 404, 'Pengingat tidak ditemukan');
  const values = {};
  if (changes.waktu_pengingat !== undefined) values.waktu_pengingat = parseWaktu(changes.waktu_pengingat);
  if (changes.keterangan !== undefined) values.keterangan = trimKeterangan(changes.keterangan);
  if (changes.is_active !== undefined) values.is_active = changes.is_active;
  await Pengingat.update(values, { where: { id } });
  return ok(res, 'Pengingat berhasil diperbarui', await findOne(req.user.id, id));
}

// DELETE /api/pengingat/:id  (REQ-REM-4)
async function remove(req, res) {
  const id = toId(req.params.id);
  if (!id) return fail(res, 404, 'Pengingat tidak ditemukan');
  if (!(await findOne(req.user.id, id))) return fail(res, 404, 'Pengingat tidak ditemukan');
  await Pengingat.destroy({ where: { id } });
  return ok(res, 'Pengingat dihapus', { id });
}

module.exports = { list, create, update, remove };
