// Tabel penghubung many-to-many catatan <-> label (bukan entitas utama)
module.exports = (sequelize, DataTypes) => {
  const CatatanLabel = sequelize.define(
    'CatatanLabel',
    {
      catatan_id: { type: DataTypes.INTEGER, primaryKey: true },
      label_id: { type: DataTypes.INTEGER, primaryKey: true },
    },
    { tableName: 'catatan_label' }
  );
  return CatatanLabel;
};
