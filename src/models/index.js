const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Skema tabel dibuat dari database/schema.sql (sama dengan aplikasi Android),
// jadi model tidak memakai sync() agar struktur tabel tidak diubah oleh Sequelize.
const db = {
  User: require('./user')(sequelize, DataTypes),
  Catatan: require('./catatan')(sequelize, DataTypes),
  Label: require('./label')(sequelize, DataTypes),
  CatatanLabel: require('./catatanLabel')(sequelize, DataTypes),
  ChecklistItem: require('./checklistItem')(sequelize, DataTypes),
  Pengingat: require('./pengingat')(sequelize, DataTypes),
  TemplateCatatan: require('./templateCatatan')(sequelize, DataTypes),
  RefreshToken: require('./refreshToken')(sequelize, DataTypes),
};

Object.values(db).forEach((model) => {
  if (model.associate) model.associate(db);
});

db.sequelize = sequelize;

module.exports = db;
