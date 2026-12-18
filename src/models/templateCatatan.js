module.exports = (sequelize, DataTypes) => {
  const TemplateCatatan = sequelize.define(
    'TemplateCatatan',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      user_id: { type: DataTypes.INTEGER, allowNull: false },
      nama_template: { type: DataTypes.STRING(50), allowNull: false },
      judul_default: { type: DataTypes.STRING(100) },
      isi_default: { type: DataTypes.TEXT },
      warna: { type: DataTypes.STRING(7), allowNull: false, defaultValue: '#FFFFFF' },
    },
    { tableName: 'template_catatan' }
  );

  TemplateCatatan.associate = (models) => {
    TemplateCatatan.belongsTo(models.User, { foreignKey: 'user_id' });
  };

  return TemplateCatatan;
};
