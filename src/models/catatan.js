module.exports = (sequelize, DataTypes) => {
  const Catatan = sequelize.define(
    'Catatan',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      user_id: { type: DataTypes.INTEGER, allowNull: false },
      judul: { type: DataTypes.STRING(100), allowNull: false },
      isi: { type: DataTypes.TEXT },
      tipe: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'teks' },
      warna: { type: DataTypes.STRING(7), allowNull: false, defaultValue: '#FFFFFF' },
      is_pinned: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      is_archived: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      is_locked: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      lampiran: { type: DataTypes.STRING(255) }, // hanya nama file; foto disimpan di HP
      deleted_at: { type: DataTypes.DATE }, // soft delete (Sampah)
      created_at: { type: DataTypes.DATE },
      updated_at: { type: DataTypes.DATE },
    },
    { tableName: 'catatan' }
  );

  Catatan.associate = (models) => {
    Catatan.belongsTo(models.User, { foreignKey: 'user_id' });
    Catatan.belongsToMany(models.Label, {
      through: models.CatatanLabel,
      foreignKey: 'catatan_id',
      otherKey: 'label_id',
      as: 'label',
    });
    Catatan.hasMany(models.ChecklistItem, { foreignKey: 'catatan_id', as: 'checklist', onDelete: 'CASCADE' });
    Catatan.hasMany(models.Pengingat, { foreignKey: 'catatan_id', as: 'pengingat', onDelete: 'CASCADE' });
  };

  return Catatan;
};
