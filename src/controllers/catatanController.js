const { Op, literal } = require('sequelize');
const { sequelize, Catatan, Label, CatatanLabel, ChecklistItem, Pengingat, User } = require('../models');
const { ok, fail } = require('../utils/response');
const { isBlank, isHexColor, toId } = require('../utils/validate');
const { isUnlocked } = require('../utils/unlock');

const TIPE = ['teks', 'checklist'];
const STATUS = ['aktif', 'arsip', 'sampah'];
const NOW = literal('CURRENT_TIMESTAMP');

// Kolom daftar. Isi dan lampiran catatan terkunci tidak dikirim (REQ-LOCK-4).
const LIST_ATTRIBUTES = [
  'id',
  'judul',
  [literal('CASE WHEN "Catatan"."is_locked" THEN NULL ELSE LEFT("Catatan"."isi", 200) END'), 'cuplikan'],
  'tipe',
  'warna',
  'is_pinned',
  'is_archived',
  'is_locked',
  [literal('(NOT "Catatan"."is_locked" AND "Catatan"."lampiran" IS NOT NULL)'), 'ada_lampiran'],
  [
    literal('EXISTS (SELECT 1 FROM pengingat p WHERE p.catatan_id = "Catatan"."id" AND p.is_active)'),
    'ada_pengingat',
  ],
  // REQ-CHK-3: ringkasan "2 dari 5 selesai" (disembunyikan untuk catatan terkunci)
  [
    literal(`CASE WHEN "Catatan"."is_locked" THEN NULL ELSE
      (SELECT COUNT(*)::int FROM checklist_item ci WHERE ci.catatan_id = "Catatan"."id") END`),
    'jumlah_item',
  ],
  [
    literal(`CASE WHEN "Catatan"."is_locked" THEN NULL ELSE
      (SELECT COUNT(*)::int FROM checklist_item ci WHERE ci.catatan_id = "Catatan"."id" AND ci.is_checked) END`),
    'item_selesai',
  ],
  'deleted_at',
  'created_at',
  'updated_at',
  [
    literal(`COALESCE((SELECT json_agg(json_build_object('id', l.id, 'nama', l.nama, 'warna', l.warna) ORDER BY l.nama)
                FROM catatan_label cl JOIN label l ON l.id = cl.label_id
               WHERE cl.catatan_id = "Catatan"."id"), '[]')`),
    'label',
  ],
];

function validateCatatan(body, partial = false) {
  const errors = {};
  const { judul, isi, tipe, warna, lampiran, label_ids: labelIds, checklist } = body;
  if (!partial || judul !== undefined) {
    if (isBlank(judul)) errors.judul = 'Judul wajib diisi';
    else if (judul.trim().length > 100) errors.judul = 'Judul maksimal 100 karakter';
  }
  if (isi !== undefined && isi !== null) {
    if (typeof isi !== 'string') errors.isi = 'Isi harus berupa teks';
    else if (isi.length > 5000) errors.isi = 'Isi maksimal 5.000 karakter';
  }
  if (tipe !== undefined && !TIPE.includes(tipe)) errors.tipe = "Tipe harus 'teks' atau 'checklist'";
  if (warna !== undefined && !isHexColor(warna)) errors.warna = 'Warna harus kode HEX, contoh #FFFFFF';
  if (lampiran !== undefined && lampiran !== null) {
    if (typeof lampiran !== 'string' || lampiran.length > 255) errors.lampiran = 'Nama file lampiran maksimal 255 karakter';
  }
  if (labelIds !== undefined && (!Array.isArray(labelIds) || labelIds.some((x) => !toId(x)))) {
    errors.label_ids = 'label_ids harus berupa daftar id label';
  }
  if (checklist !== undefined) {
    if (!Array.isArray(checklist) || checklist.some((it) => !it || isBlank(it.teks) || it.teks.trim().length > 200)) {
      errors.checklist = 'Setiap item checklist wajib berisi teks maksimal 200 karakter';
    }
  }
  return errors;
}

// Pastikan semua label milik user yang sedang login (REQ-OTO-4)
async function checkLabels(userId, labelIds, transaction) {
  if (!labelIds || !labelIds.length) return true;
  const ids = [...new Set(labelIds.map(Number))];
  const n = await Label.count({ where: { user_id: userId, id: { [Op.in]: ids } }, transaction });
  return n === ids.length;
}

async function setLabels(catatanId, labelIds, transaction) {
  await CatatanLabel.destroy({ where: { catatan_id: catatanId }, transaction });
  const ids = [...new Set((labelIds || []).map(Number))];
  if (ids.length) {
    await CatatanLabel.bulkCreate(
      ids.map((labelId) => ({ catatan_id: catatanId, label_id: labelId })),
      { transaction }
    );
  }
}

async function hasPin(userId, transaction) {
  const user = await User.findByPk(userId, { attributes: ['pin_hash'], transaction });
  return user !== null && user.pin_hash !== null;
}

// Data milik pengguna lain dianggap tidak ada (404), bukan 403 (REQ-OTO-4)
function findOwned(userId, id, transaction) {
  return Catatan.findOne({ where: { id, user_id: userId }, raw: true, transaction });
}

// GET /api/catatan?search=&label=&status=aktif|arsip|sampah  (REQ-CAT-3, REQ-CAT-6, REQ-CAT-8, REQ-LBL-7)
async function list(req, res) {
  const status = req.query.status || 'aktif';
  if (!STATUS.includes(status)) return fail(res, 400, "Status harus 'aktif', 'arsip', atau 'sampah'");

  const and = [{ user_id: req.user.id }];
  const replacements = {};
  if (status === 'aktif') and.push({ deleted_at: null, is_archived: false });
  if (status === 'arsip') and.push({ deleted_at: null, is_archived: true });
  if (status === 'sampah') and.push({ deleted_at: { [Op.ne]: null } });

  if (req.query.label !== undefined) {
    const labelId = toId(req.query.label);
    if (!labelId) return fail(res, 400, 'Parameter label harus berupa id label');
    replacements.labelId = labelId;
    and.push(
      literal('EXISTS (SELECT 1 FROM catatan_label cl WHERE cl.catatan_id = "Catatan"."id" AND cl.label_id = :labelId)')
    );
  }

  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  if (search) {
    replacements.search = `%${search}%`;
    // Catatan terkunci hanya dicocokkan pada judul (REQ-CAT-8)
    and.push({
      [Op.or]: [
        { judul: { [Op.iLike]: replacements.search } },
        literal(`(NOT "Catatan"."is_locked" AND ("Catatan"."isi" ILIKE :search
          OR EXISTS (SELECT 1 FROM checklist_item ci WHERE ci.catatan_id = "Catatan"."id" AND ci.teks ILIKE :search)))`),
      ],
    });
  }

  const order =
    status === 'sampah'
      ? [['deleted_at', 'DESC']]
      : [
          ['is_pinned', 'DESC'],
          ['updated_at', 'DESC'],
        ];
  const rows = await Catatan.findAll({
    attributes: LIST_ATTRIBUTES,
    where: { [Op.and]: and },
    order,
    replacements,
    raw: true,
  });
  return ok(res, 'Daftar catatan', rows);
}

// GET /api/catatan/:id  (REQ-CAT-4, REQ-LOCK-4)
async function detail(req, res) {
  const id = toId(req.params.id);
  if (!id) return fail(res, 404, 'Catatan tidak ditemukan');
  const c = await findOwned(req.user.id, id);
  if (!c) return fail(res, 404, 'Catatan tidak ditemukan');

  const label = await Label.findAll({
    attributes: ['id', 'nama', 'warna'],
    include: [{ model: Catatan, attributes: [], where: { id }, through: { attributes: [] } }],
    order: [['nama', 'ASC']],
    raw: true,
  });
  const base = {
    id: c.id, judul: c.judul, tipe: c.tipe, warna: c.warna,
    is_pinned: c.is_pinned, is_archived: c.is_archived, is_locked: c.is_locked,
    deleted_at: c.deleted_at, created_at: c.created_at, updated_at: c.updated_at,
    label,
  };

  // Catatan terkunci: isi hanya dikirim jika PIN sudah diverifikasi server
  if (c.is_locked && !isUnlocked(req, id)) {
    return ok(res, 'Catatan terkunci, verifikasi PIN untuk membuka', {
      ...base, terkunci: true, isi: null, lampiran: null, checklist: [], pengingat: [],
    });
  }

  const [checklist, pengingat] = await Promise.all([
    ChecklistItem.findAll({
      attributes: ['id', 'teks', 'is_checked', 'urutan'],
      where: { catatan_id: id },
      order: [['urutan', 'ASC'], ['id', 'ASC']],
      raw: true,
    }),
    Pengingat.findAll({
      attributes: ['id', 'waktu_pengingat', 'keterangan', 'is_active'],
      where: { catatan_id: id },
      order: [['waktu_pengingat', 'ASC']],
      raw: true,
    }),
  ]);
  return ok(res, 'Detail catatan', {
    ...base, terkunci: false, isi: c.isi, lampiran: c.lampiran, checklist, pengingat,
  });
}

// POST /api/catatan  (REQ-CAT-1, REQ-CAT-2)
async function create(req, res) {
  const body = req.body || {};
  const errors = validateCatatan(body);
  if (Object.keys(errors).length) return fail(res, 400, 'Data tidak valid', errors);

  const t = await sequelize.transaction();
  try {
    if (!(await checkLabels(req.user.id, body.label_ids, t))) {
      await t.rollback();
      return fail(res, 400, 'Data tidak valid', { label_ids: 'Label tidak ditemukan' });
    }
    if (body.is_locked === true && !(await hasPin(req.user.id, t))) {
      await t.rollback();
      return fail(res, 400, 'Buat PIN terlebih dahulu sebelum mengunci catatan');
    }
    const catatan = await Catatan.create(
      {
        user_id: req.user.id,
        judul: body.judul.trim(),
        isi: body.isi ?? null,
        tipe: body.tipe ?? 'teks',
        warna: body.warna ?? '#FFFFFF',
        is_pinned: body.is_pinned === true,
        is_locked: body.is_locked === true,
        lampiran: body.lampiran ?? null,
      },
      { transaction: t }
    );
    const { id } = catatan;
    await setLabels(id, body.label_ids, t);
    if (Array.isArray(body.checklist)) {
      await ChecklistItem.bulkCreate(
        body.checklist.map((it, i) => ({
          catatan_id: id,
          teks: it.teks.trim(),
          is_checked: it.is_checked === true,
          urutan: i,
        })),
        { transaction: t }
      );
    }
    await t.commit();
    return ok(res, 'Catatan berhasil dibuat', { id }, 201);
  } catch (err) {
    await t.rollback();
    throw err;
  }
}

// PUT /api/catatan/:id  (REQ-CAT-5)
async function update(req, res) {
  const id = toId(req.params.id);
  const body = req.body || {};
  if (!id) return fail(res, 404, 'Catatan tidak ditemukan');
  const errors = validateCatatan(body);
  if (Object.keys(errors).length) return fail(res, 400, 'Data tidak valid', errors);

  const t = await sequelize.transaction();
  try {
    const c = await findOwned(req.user.id, id, t);
    if (!c || c.deleted_at) {
      await t.rollback();
      return fail(res, 404, 'Catatan tidak ditemukan');
    }
    if (c.is_locked && !isUnlocked(req, id)) {
      await t.rollback();
      return fail(res, 400, 'Catatan terkunci, verifikasi PIN terlebih dahulu');
    }
    if (!(await checkLabels(req.user.id, body.label_ids, t))) {
      await t.rollback();
      return fail(res, 400, 'Data tidak valid', { label_ids: 'Label tidak ditemukan' });
    }
    const values = {
      judul: body.judul.trim(),
      isi: body.isi ?? null,
      tipe: body.tipe ?? c.tipe,
      warna: body.warna ?? c.warna,
      updated_at: NOW,
    };
    // lampiran hanya diubah jika dikirim (null = hapus lampiran), agar tidak terhapus tanpa sengaja
    if (Object.prototype.hasOwnProperty.call(body, 'lampiran')) values.lampiran = body.lampiran ?? null;
    await Catatan.update(values, { where: { id }, transaction: t });
    if (body.label_ids !== undefined) await setLabels(id, body.label_ids, t);
    await t.commit();
    return ok(res, 'Catatan berhasil diperbarui', { id });
  } catch (err) {
    await t.rollback();
    throw err;
  }
}

// PATCH /api/catatan/:id/status  (REQ-CAT-6, REQ-CAT-7, REQ-LOCK-3)
const AKSI = {
  sematkan: { is_pinned: true },
  lepas_sematan: { is_pinned: false },
  arsipkan: { is_archived: true, is_pinned: false },
  keluarkan_arsip: { is_archived: false },
  kunci: { is_locked: true },
  buka_kunci: { is_locked: false },
  sampah: { deleted_at: NOW, is_pinned: false },
  pulihkan: { deleted_at: null },
};

async function updateStatus(req, res) {
  const id = toId(req.params.id);
  const { aksi } = req.body || {};
  if (!id) return fail(res, 404, 'Catatan tidak ditemukan');
  if (!Object.prototype.hasOwnProperty.call(AKSI, aksi)) {
    return fail(res, 400, `Aksi harus salah satu dari: ${Object.keys(AKSI).join(', ')}`);
  }
  const c = await findOwned(req.user.id, id);
  if (!c) return fail(res, 404, 'Catatan tidak ditemukan');

  const diSampah = c.deleted_at !== null;
  if (aksi === 'pulihkan' && !diSampah) return fail(res, 400, 'Catatan tidak berada di Sampah');
  if (aksi !== 'pulihkan' && diSampah) return fail(res, 400, 'Pulihkan catatan dari Sampah terlebih dahulu');
  if (aksi === 'kunci' && !(await hasPin(req.user.id))) {
    return fail(res, 400, 'Buat PIN terlebih dahulu sebelum mengunci catatan');
  }
  if (aksi === 'buka_kunci' && !isUnlocked(req, id)) {
    return fail(res, 400, 'Verifikasi PIN diperlukan untuk membuka kunci permanen');
  }

  await Catatan.update({ ...AKSI[aksi], updated_at: NOW }, { where: { id } });
  return ok(res, 'Status catatan diperbarui', { id, aksi });
}

// DELETE /api/catatan/:id  hapus permanen dari Sampah (REQ-CAT-7)
async function remove(req, res) {
  const id = toId(req.params.id);
  if (!id) return fail(res, 404, 'Catatan tidak ditemukan');
  const c = await findOwned(req.user.id, id);
  if (!c) return fail(res, 404, 'Catatan tidak ditemukan');
  if (!c.deleted_at) return fail(res, 400, 'Pindahkan catatan ke Sampah terlebih dahulu');
  // checklist_item, pengingat, dan catatan_label ikut terhapus (ON DELETE CASCADE)
  await Catatan.destroy({ where: { id } });
  // lampiran dikembalikan agar aplikasi menghapus file lokalnya
  return ok(res, 'Catatan dihapus permanen', { id, lampiran: c.lampiran });
}

module.exports = { list, detail, create, update, updateStatus, remove };
