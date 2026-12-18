module.exports = (sequelize, DataTypes) => {
  const ChecklistItem = sequelize.define(
    'ChecklistItem',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      catatan_id: { type: DataTypes.INTEGER, allowNull: false },
      teks: { type: DataTypes.STRING(200), allowNull: false },
      is_checked: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      urutan: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    },
    { tableName: 'checklist_item' }
  );

  ChecklistItem.associate = (models) => {
    ChecklistItem.belongsTo(models.Catatan, { foreignKey: 'catatan_id' });
  };

  return ChecklistItem;
};
