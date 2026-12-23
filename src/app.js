const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { sequelize } = require('./models');
const { ok, fail } = require('./utils/response');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
// Vercel berada di depan proxy: IP asli klien dibaca dari X-Forwarded-For (untuk rate limit)
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Dokumentasi dipasang sebelum helmet: Swagger UI memuat script dari CDN dan script inline,
// yang akan diblokir oleh Content-Security-Policy bawaan helmet.
app.use(require('./docs/swagger'));

app.use(helmet());

// Halaman Asisten Memo (public/chat.html). Di Vercel folder public dilayani langsung oleh CDN.
app.use(express.static(path.join(__dirname, '..', 'public')));
app.get('/chat', (req, res) => res.redirect('/chat.html'));
app.use(cors());
app.use(express.json());

app.get('/api/health', async (req, res) => {
  try {
    await sequelize.authenticate();
    return ok(res, 'API Memo & Supabase PostgreSQL terhubung');
  } catch (err) {
    return fail(res, 500, 'Gagal terhubung ke database');
  }
});

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/catatan', require('./routes/catatanRoutes'));
app.use('/api/label', require('./routes/labelRoutes'));
app.use('/api/checklist', require('./routes/checklistRoutes'));
app.use('/api/pengingat', require('./routes/pengingatRoutes'));
app.use('/api/pin', require('./routes/pinRoutes'));
app.use('/api/template', require('./routes/templateRoutes'));
app.use('/api/chat', require('./routes/chatRoutes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
