const bcrypt = require('bcrypt');
const { User, Catatan } = require('../models');
const { ok, fail } = require('../utils/response');
const { toId } = require('../utils/validate');
const { signUnlockToken } = require('../utils/token');

const SALT_ROUNDS = 10;
const POLA_PIN = /^\d{4,6}$/;

function ambilUser(userId) {
  return User.findByPk(userId, { attributes: ['id', 'password_hash', 'pin_hash'] });
}

// POST /api/pin  (REQ-LOCK-1, REQ-LOCK-2)
// Membuat PIN: { pin } -> 201. Mengubah PIN: { pin_lama, pin } -> 200.
async function setPin(req, res) {
  const { pin, pin_lama: pinLama } = req.body || {};
  if (typeof pin !== 'string' || !POLA_PIN.test(pin)) {
    return fail(res, 400, 'Data tidak valid', { pin: 'PIN harus 4 sampai 6 digit angka' });
  }
  const user = await ambilUser(req.user.id);
  if (!user) return fail(res, 401, 'Akun tidak ditemukan');

  const mengubah = user.pin_hash !== null;
  if (mengubah) {
    if (typeof pinLama !== 'string' || pinLama === '') {
      return fail(res, 400, 'Data tidak valid', { pin_lama: 'Masukkan PIN lama' });
    }
    if (!(await bcrypt.compare(pinLama, user.pin_hash))) {
      return fail(res, 400, 'PIN salah', { pin_lama: 'PIN salah' });
    }
  }

  // PIN hanya disimpan sebagai hash bcrypt dan tidak pernah dikirim balik
  user.pin_hash = await bcrypt.hash(pin, SALT_ROUNDS);
  await user.save();
  return ok(res, mengubah ? 'PIN berhasil diubah' : 'PIN berhasil dibuat', { hasPin: true }, mengubah ? 200 : 201);
}

// POST /api/pin/verify  { pin, catatan_id }  (REQ-LOCK-5, REQ-LOCK-7)
// PIN benar -> unlockToken 5 menit yang hanya membuka catatan_id tersebut (header X-Unlock-Token).
// PIN salah -> 400, bukan 401, agar aplikasi tidak mencoba refresh token.
async function verify(req, res) {
  const { pin } = req.body || {};
  const catatanId = toId(req.body && req.body.catatan_id);
  if (!catatanId) return fail(res, 400, 'Data tidak valid', { catatan_id: 'catatan_id wajib diisi' });

  const catatan = await Catatan.findOne({ attributes: ['id'], where: { id: catatanId, user_id: req.user.id } });
  if (!catatan) return fail(res, 404, 'Catatan tidak ditemukan');

  const user = await ambilUser(req.user.id);
  if (!user) return fail(res, 401, 'Akun tidak ditemukan');
  if (user.pin_hash === null) return fail(res, 400, 'PIN belum dibuat');
  if (typeof pin !== 'string' || !(await bcrypt.compare(pin, user.pin_hash))) {
    return fail(res, 400, 'PIN salah', { pin: 'PIN salah' });
  }
  return ok(res, 'PIN benar', { unlockToken: signUnlockToken(user.id, catatanId) });
}

// POST /api/pin/reset  (REQ-LOCK-10): lupa PIN, verifikasi dengan password akun lalu hapus PIN lama.
async function reset(req, res) {
  const { password } = req.body || {};
  const user = await ambilUser(req.user.id);
  if (!user) return fail(res, 401, 'Akun tidak ditemukan');
  if (typeof password !== 'string' || !(await bcrypt.compare(password, user.password_hash))) {
    return fail(res, 400, 'Password salah', { password: 'Password salah' });
  }
  // Catatan tetap terkunci; pengguna membuat PIN baru untuk membukanya.
  user.pin_hash = null;
  await user.save();
  return ok(res, 'PIN direset. Silakan buat PIN baru.', { hasPin: false });
}

module.exports = { setPin, verify, reset };
