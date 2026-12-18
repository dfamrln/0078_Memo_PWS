const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const { User, RefreshToken } = require('../models');
const { ok, fail } = require('../utils/response');
const { isBlank, isEmail } = require('../utils/validate');
const {
  signAccessToken,
  signRefreshToken,
  hashToken,
  refreshExpiryDate,
} = require('../utils/token');

const SALT_ROUNDS = 10;

// POST /api/auth/register  (REQ-AUTH-1, REQ-AUTH-2, REQ-AUTH-3, REQ-OTO-1)
async function register(req, res) {
  const { nama, email, password } = req.body || {};
  const errors = {};
  if (isBlank(nama)) errors.nama = 'Nama tidak boleh kosong';
  else if (nama.trim().length > 100) errors.nama = 'Nama maksimal 100 karakter';
  if (!isEmail(email)) errors.email = 'Format email tidak valid';
  else if (email.trim().length > 150) errors.email = 'Email maksimal 150 karakter';
  if (typeof password !== 'string' || password.length < 8) {
    errors.password = 'Password minimal 8 karakter';
  }
  if (Object.keys(errors).length) return fail(res, 400, 'Data tidak valid', errors);

  const emailNorm = email.trim().toLowerCase();
  const exists = await User.findOne({ where: { email: emailNorm }, attributes: ['id'] });
  if (exists) {
    return fail(res, 409, 'Email sudah terdaftar', { email: 'Email sudah terdaftar' });
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  // role tidak diterima dari klien: selalu memakai nilai bawaan 'user'
  const user = await User.create({ nama: nama.trim(), email: emailNorm, password_hash: passwordHash });
  const { id, role, created_at: createdAt } = user.get({ plain: true });
  return ok(
    res,
    'Registrasi berhasil, silakan login',
    { id, nama: user.nama, email: user.email, role, created_at: createdAt },
    201
  );
}

// POST /api/auth/login  (REQ-AUTH-4, REQ-AUTH-5)
async function login(req, res) {
  const { email, password } = req.body || {};
  if (isBlank(email) || typeof password !== 'string' || password === '') {
    return fail(res, 400, 'Email dan password wajib diisi');
  }
  const user = await User.findOne({
    where: { email: email.trim().toLowerCase() },
    attributes: ['id', 'nama', 'email', 'role', 'password_hash', 'pin_hash'],
    raw: true,
  });
  const valid = user ? await bcrypt.compare(password, user.password_hash) : false;
  if (!valid) return fail(res, 401, 'Email atau password salah');

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  await RefreshToken.create({
    user_id: user.id,
    token_hash: hashToken(refreshToken),
    expires_at: refreshExpiryDate(),
  });

  return ok(res, 'Login berhasil', {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      nama: user.nama,
      email: user.email,
      role: user.role,
      hasPin: user.pin_hash !== null,
    },
  });
}

// POST /api/auth/refresh  (REQ-AUTH-7)
async function refresh(req, res) {
  const { refreshToken } = req.body || {};
  if (isBlank(refreshToken)) return fail(res, 400, 'Refresh token wajib diisi');

  let payload;
  try {
    payload = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
  } catch (err) {
    return fail(res, 401, 'Refresh token tidak valid atau sudah kedaluwarsa');
  }

  const stored = await RefreshToken.findOne({
    where: {
      token_hash: hashToken(refreshToken),
      user_id: Number(payload.sub),
      expires_at: { [Op.gt]: new Date() },
    },
    include: [{ model: User, attributes: ['id', 'role'] }],
  });
  if (!stored || !stored.User) return fail(res, 401, 'Refresh token tidak valid atau sudah dicabut');

  return ok(res, 'Token diperbarui', { accessToken: signAccessToken(stored.User) });
}

// POST /api/auth/logout  (REQ-AUTH-8)
async function logout(req, res) {
  const { refreshToken } = req.body || {};
  if (!isBlank(refreshToken)) {
    await RefreshToken.destroy({ where: { token_hash: hashToken(refreshToken), user_id: req.user.id } });
  }
  // sekalian bersihkan token kedaluwarsa milik user ini
  await RefreshToken.destroy({ where: { user_id: req.user.id, expires_at: { [Op.lte]: new Date() } } });
  return ok(res, 'Logout berhasil');
}

// GET /api/auth/me
async function me(req, res) {
  const row = await User.findByPk(req.user.id, {
    attributes: ['id', 'nama', 'email', 'role', 'pin_hash', 'created_at'],
    raw: true,
  });
  if (!row) return fail(res, 401, 'Akun tidak ditemukan');
  const { pin_hash: pinHash, ...user } = row;
  return ok(res, 'Data akun', { ...user, hasPin: pinHash !== null });
}

module.exports = { register, login, refresh, logout, me };
