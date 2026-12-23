const { rateLimit } = require('express-rate-limit');
const { fail } = require('../utils/response');

// Membatasi percobaan tebak password dan PIN. Penyimpanan di memori: di Vercel
// batas ini berlaku per instance function, cukup untuk menahan percobaan beruntun.
function limiter({ windowMinutes, max, message }) {
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    handler: (req, res) => fail(res, 429, message),
  });
}

const loginLimiter = limiter({
  windowMinutes: 15,
  max: 10,
  message: 'Terlalu banyak percobaan login, coba lagi 15 menit lagi',
});

const pinLimiter = limiter({
  windowMinutes: 5,
  max: 5,
  message: 'Terlalu banyak percobaan PIN, coba lagi 5 menit lagi',
});

// Membatasi pemakaian kuota layanan AI
const chatLimiter = limiter({
  windowMinutes: 1,
  max: 10,
  message: 'Terlalu banyak pesan ke asisten, tunggu sebentar lalu coba lagi',
});

module.exports = { loginLimiter, pinLimiter, chatLimiter };
