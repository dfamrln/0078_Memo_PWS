// Membuat 8 tabel Memo dari database/schema.sql di database pada DATABASE_URL (atau POSTGRES_URL).
// Pakai: npm run db:init   (aman dijalankan ulang: berhenti jika tabel users sudah ada)
const fs = require('fs');
const path = require('path');
const sequelize = require('../src/config/db');

(async () => {
  try {
    await sequelize.authenticate();
    const [rows] = await sequelize.query("SELECT to_regclass('public.users') AS ada");
    if (rows[0].ada) {
      console.log('Tabel sudah ada, tidak ada yang diubah.');
    } else {
      await sequelize.query(fs.readFileSync(path.join(__dirname, '..', 'database', 'schema.sql'), 'utf8'));
      console.log('Skema Memo berhasil dibuat (8 tabel).');
    }
  } catch (err) {
    console.error('Gagal membuat skema:', err.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
})();
