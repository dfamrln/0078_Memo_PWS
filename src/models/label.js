module.exports = (sequelize, DataTypes) => {
  const Label = sequelize.define(
    'Label',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      user_id: { type: DataTypes.INTEGER, allowNull: false },
      nama: { type: DataTypes.STRING(30), allowNull: false },
      warna: { type: DataTypes.STRING(7), allowNull: false, defaultValue: '#9E9E9E' },
    },
    { tableName: 'label' }
  );

  Label.associate = (models) => {
    Label.belongsTo(models.User, { foreignKey: 'user_id' });
    Label.belongsToMany(models.Catatan, {
      through: models.CatatanLabel,
      foreignKey: 'label_id',
      otherKey: 'catatan_id',
    });
  };

  return Label;
};
