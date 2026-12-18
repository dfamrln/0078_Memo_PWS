module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define(
    'User',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      nama: { type: DataTypes.STRING(100), allowNull: false },
      email: { type: DataTypes.STRING(150), allowNull: false, unique: true },
      password_hash: { type: DataTypes.TEXT, allowNull: false },
      pin_hash: { type: DataTypes.TEXT },
      // Satu-satunya peran adalah 'user' (CHECK di database). Tidak pernah diterima dari klien.
      role: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'user' },
      created_at: { type: DataTypes.DATE },
    },
    { tableName: 'users' }
  );

  User.associate = (models) => {
    User.hasMany(models.Catatan, { foreignKey: 'user_id', onDelete: 'CASCADE' });
    User.hasMany(models.Label, { foreignKey: 'user_id', onDelete: 'CASCADE' });
    User.hasMany(models.TemplateCatatan, { foreignKey: 'user_id', onDelete: 'CASCADE' });
    User.hasMany(models.RefreshToken, { foreignKey: 'user_id', onDelete: 'CASCADE' });
  };

  return User;
};
