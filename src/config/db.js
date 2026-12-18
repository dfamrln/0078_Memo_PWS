const { Sequelize } = require('sequelize');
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
  dialectOptions: useSsl ? { ssl: { require: true, rejectUnauthorized: false } } : {},
  pool: { max: 5, min: 0, idle: 10000 },
  define: {
    freezeTableName: true, // nama tabel sama persis dengan schema.sql
    timestamps: false, // created_at / updated_at dikelola manual seperti di SRS
    underscored: true,
  },
});

module.exports = sequelize;
