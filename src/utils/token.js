const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const ACCESS_EXPIRES = '15m'; // REQ-AUTH-4
const REFRESH_DAYS = 7; // REQ-AUTH-4
const UNLOCK_EXPIRES = '5m'; // REQ-LOCK-7

function signAccessToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_ACCESS_SECRET, {
    expiresIn: ACCESS_EXPIRES,
  });
}

function signRefreshToken(user) {
  // jti acak agar setiap refresh token unik walau dibuat di detik yang sama
  return jwt.sign(
    { sub: user.id, jti: crypto.randomUUID() },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: `${REFRESH_DAYS}d` }
  );
}

// Token buka kunci untuk SATU catatan (cid), dibaca oleh utils/unlock.js lewat header X-Unlock-Token
function signUnlockToken(userId, catatanId) {
  return jwt.sign({ sub: userId, scope: 'unlock', cid: catatanId }, process.env.JWT_ACCESS_SECRET, {
    expiresIn: UNLOCK_EXPIRES,
  });
}

// Refresh token disimpan di database dalam bentuk hash, bukan teks asli
function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function refreshExpiryDate() {
  return new Date(Date.now() + REFRESH_DAYS * 24 * 60 * 60 * 1000);
}

module.exports = { signAccessToken, signRefreshToken, signUnlockToken, hashToken, refreshExpiryDate };
