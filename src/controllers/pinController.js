const bcrypt = require('bcrypt');
const { User } = require('../models');
const { ok, fail } = require('../utils/response');
const { signUnlockToken } = require('../utils/token');

const SALT_ROUNDS = 10;
const PIN_RE = /^\d{4,6}$/;
const isPin = (v) => typeof v === 'string' && PIN_RE.test(v);

// PIN salah dijawab 400, bukan 401: 401 membuat aplikasi mencoba refresh token.

// POST /api/pin  buat PIN baru atau ubah PIN (REQ-LOCK-1, REQ-LOCK-2)
async function setPin(req, res) {
  const { pin, pin_lama: pinLama } = req.body || {};
  const user = await User.findByPk(req.user.id, { attributes: ['id', 'pin_hash'] });
  if (!user) return fail(res, 401, 'Akun tidak ditemukan');

  const errors = {};
  if (!isPin(pin)) errors.pin = 'PIN harus 4-6 digit angka';
  if (user.pin_hash !== null && (typeof pinLama !== 'string' || pinLama === '')) {
    errors.pin_lama = 'PIN lama wajib diisi untuk mengubah PIN';
  }
  if (Object.keys(errors).length) return fail(res, 400, 'Data tidak valid', errors);

  const mengubah = user.pin_hash !== null;
  if (mengubah && !(await bcrypt.compare(pinLama, user.pin_hash))) return fail(res, 400, 'PIN salah');

  // PIN disimpan sebagai hash bcrypt dan tidak pernah dikirim balik
  user.pin_hash = await bcrypt.hash(pin, SALT_ROUNDS);
  await user.save();
  return ok(res, mengubah ? 'PIN berhasil diubah' : 'PIN berhasil dibuat', { hasPin: true });
}

// POST /api/pin/verify  (REQ-LOCK-7)
async function verify(req, res) {
  const { pin } = req.body || {};
  if (typeof pin !== 'string' || pin === '') {
    return fail(res, 400, 'Data tidak valid', { pin: 'PIN wajib diisi' });
  }
  const user = await User.findByPk(req.user.id, { attributes: ['id', 'pin_hash'] });
  if (!user) return fail(res, 401, 'Akun tidak ditemukan');
  if (user.pin_hash === null) return fail(res, 400, 'PIN belum dibuat');
  if (!(await bcrypt.compare(pin, user.pin_hash))) return fail(res, 400, 'PIN salah');

  return ok(res, 'PIN benar', { unlockToken: signUnlockToken(user.id) });
}

// POST /api/pin/reset  reset PIN dengan password akun (REQ-LOCK-10)
async function reset(req, res) {
  const { password } = req.body || {};
  if (typeof password !== 'string' || password === '') {
    return fail(res, 400, 'Data tidak valid', { password: 'Password wajib diisi' });
  }
  const user = await User.findByPk(req.user.id, { attributes: ['id', 'password_hash', 'pin_hash'] });
  if (!user) return fail(res, 401, 'Akun tidak ditemukan');
  if (!(await bcrypt.compare(password, user.password_hash))) return fail(res, 400, 'Password salah');

  user.pin_hash = null;
  await user.save();
  return ok(res, 'PIN direset, silakan buat PIN baru', { hasPin: false });
}

module.exports = { setPin, verify, reset };
