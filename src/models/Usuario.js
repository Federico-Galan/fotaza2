const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Usuario = sequelize.define('Usuario', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    nombre: {
        type: DataTypes.STRING(100),
        allowNull: false
    },
    email: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true,
        validate: {
            isEmail: true
        }
    },
    password: {
        type: DataTypes.STRING(255),
        allowNull: false
    },
    bio: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    avatar: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    activo: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    publicaciones_bajadas: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    rol: {
        type: DataTypes.ENUM('usuario', 'validador', 'admin'),
        defaultValue: 'usuario'
    },
    created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    }
}, {
    tableName: 'usuarios',
    timestamps: false,  // Porque usamos created_at manual
    indexes: [
        {
            name: 'idx_usuarios_activo_nombre',
            fields: ['activo', 'nombre']
        }
    ]
});

module.exports = Usuario;