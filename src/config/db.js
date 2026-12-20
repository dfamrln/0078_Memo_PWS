const {
  Sequelize,
  ConnectionRefusedError,
  ConnectionTimedOutError,
  ConnectionAcquireTimeoutError,
  HostNotReachableError,
} = require('sequelize');
const pg = require('pg');
require('dotenv').config();

// DATABASE_URL diutamakan; POSTGRES_URL dipakai jika project disambungkan ke Supabase lewat Vercel.
const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;

// Supabase mewajibkan SSL. Set DB_SSL=false hanya untuk PostgreSQL lokal.
const useSsl = process.env.DB_SSL !== 'false';

function cleanUrl(url) {
  if (!url) return url;
  // sslmode di URL bentrok dengan opsi ssl di bawah, jadi dihapus
  const u = new URL(url);
  u.searchParams.delete('sslmode');
  return u.toString();
}

const sequelize = new Sequelize(cleanUrl(connectionString) || 'postgres://localhost/memo', {
  dialect: 'postgres',
  dialectModule: pg, // wajib di Vercel agar driver pg ikut ter-bundle
  logging: false,
  timezone: '+00:00',
  dialectOptions: {
    ...(useSsl ? { ssl: { require: true, rejectUnauthorized: false } } : {}),
    // Koneksi dijaga tetap hidup agar tidak diputus diam-diam oleh jaringan atau pooler Supabase
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  },
  // Koneksi menganggur ditutup lebih dulu (10 detik); tunggu koneksi baru paling lama 15 detik
  pool: { max: 5, min: 0, idle: 10000, acquire: 15000 },
  // Gagal membuka koneksi (query belum dijalankan) aman dicoba ulang sekali
  retry: {
    max: 2,
    match: [
      ConnectionRefusedError,
      ConnectionTimedOutError,
      ConnectionAcquireTimeoutError,
      HostNotReachableError,
      /EAI_AGAIN/,
      /timeout exceeded when trying to connect/i,
    ],
  },
  define: {
    freezeTableName: true, // nama tabel sama persis dengan schema.sql
    timestamps: false, // created_at / updated_at dikelola manual seperti di SRS
    underscored: true,
  },
});

module.exports = sequelize;
