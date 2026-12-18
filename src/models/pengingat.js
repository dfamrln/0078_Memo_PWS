module.exports = (sequelize, DataTypes) => {
  const Pengingat = sequelize.define(
    'Pengingat',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      catatan_id: { type: DataTypes.INTEGER, allowNull: false },
      waktu_pengingat: { type: DataTypes.DATE, allowNull: false }, // TIMESTAMPTZ
      keterangan: { type: DataTypes.STRING(100) },
      is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    { tableName: 'pengingat' }
  );

  Pengingat.associate = (models) => {
    Pengingat.belongsTo(models.Catatan, { foreignKey: 'catatan_id' });
  };

  return Pengingat;
};
