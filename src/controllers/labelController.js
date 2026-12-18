const { Op, fn, col, where: sqlWhere, literal } = require('sequelize');
const { Label } = require('../models');
const { ok, fail } = require('../utils/response');
const { isBlank, isHexColor, toId } = require('../utils/validate');

const LABEL_FIELDS = ['id', 'nama', 'warna'];

function validateLabel(body) {
  const errors = {};
  if (isBlank(body.nama)) errors.nama = 'Nama label wajib diisi';
  else if (body.nama.trim().length > 30) errors.nama = 'Nama label maksimal 30 karakter';
  if (body.warna !== undefined && !isHexColor(body.warna)) errors.warna = 'Warna harus kode HEX, contoh #9E9E9E';
  return errors;
}

// Nama label unik per user tanpa membedakan huruf besar/kecil (REQ-LBL-2)
async function namaDipakai(userId, nama, exceptId = 0) {
  const found = await Label.findOne({
    attributes: ['id'],
    where: {
      user_id: userId,
      id: { [Op.ne]: exceptId },
      [Op.and]: sqlWhere(fn('LOWER', col('nama')), nama.trim().toLowerCase()),
    },
  });
  return found !== null;
}

// GET /api/label?search=  (REQ-LBL-3, REQ-LBL-6)
async function list(req, res) {
  const where = { user_id: req.user.id };
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  if (search) where.nama = { [Op.iLike]: `%${search}%` };

  const rows = await Label.findAll({
    attributes: [
      ...LABEL_FIELDS,
      // jumlah_catatan tidak menghitung catatan di Sampah
      [
        literal(`(SELECT COUNT(*)::int FROM catatan_label cl JOIN catatan c ON c.id = cl.catatan_id
                   WHERE cl.label_id = "Label"."id" AND c.deleted_at IS NULL)`),
        'jumlah_catatan',
      ],
    ],
    where,
    order: [['nama', 'ASC']],
    raw: true,
  });
  return ok(res, 'Daftar label', rows);
}

// POST /api/label  (REQ-LBL-1, REQ-LBL-2)
async function create(req, res) {
  const body = req.body || {};
  const errors = validateLabel(body);
  if (Object.keys(errors).length) return fail(res, 400, 'Data tidak valid', errors);
  if (await namaDipakai(req.user.id, body.nama)) {
    return fail(res, 409, 'Nama label sudah dipakai', { nama: 'Nama label sudah dipakai' });
  }
  const label = await Label.create({
    user_id: req.user.id,
    nama: body.nama.trim(),
    warna: body.warna ?? '#9E9E9E',
  });
  return ok(res, 'Label berhasil dibuat', pick(label), 201);
}

// PUT /api/label/:id  (REQ-LBL-4)
async function update(req, res) {
  const id = toId(req.params.id);
  const body = req.body || {};
  if (!id) return fail(res, 404, 'Label tidak ditemukan');
  const errors = validateLabel(body);
  if (Object.keys(errors).length) return fail(res, 400, 'Data tidak valid', errors);
  const label = await Label.findOne({ where: { id, user_id: req.user.id } });
  if (!label) return fail(res, 404, 'Label tidak ditemukan');
  if (await namaDipakai(req.user.id, body.nama, id)) {
    return fail(res, 409, 'Nama label sudah dipakai', { nama: 'Nama label sudah dipakai' });
  }
  label.nama = body.nama.trim();
  if (body.warna !== undefined) label.warna = body.warna;
  await label.save();
  return ok(res, 'Label berhasil diperbarui', pick(label));
}

// DELETE /api/label/:id  (REQ-LBL-5) hanya melepas label dari catatan
async function remove(req, res) {
  const id = toId(req.params.id);
  if (!id) return fail(res, 404, 'Label tidak ditemukan');
  // relasi di catatan_label ikut terhapus (ON DELETE CASCADE), catatannya tetap ada
  const deleted = await Label.destroy({ where: { id, user_id: req.user.id } });
  if (!deleted) return fail(res, 404, 'Label tidak ditemukan');
  return ok(res, 'Label dihapus', { id });
}

function pick(label) {
  return { id: label.id, nama: label.nama, warna: label.warna };
}

module.exports = { list, create, update, remove };
