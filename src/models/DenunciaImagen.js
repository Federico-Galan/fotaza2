const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const DenunciaImagen = sequelize.define('DenunciaImagen', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    imagen_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'imagenes',
            key: 'id'
        }
    },
    usuario_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'usuarios',
            key: 'id'
        }
    },
    motivo: {
        type: DataTypes.STRING(100),
        allowNull: false
    },
    descripcion: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    estado: {
        type: DataTypes.ENUM('pendiente', 'aprobada', 'rechazada'),
        defaultValue: 'pendiente'
    },
    created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    }
}, {
    tableName: 'denuncias_imagenes',
    timestamps: false,
    indexes: [
        {
            unique: true,
            fields: ['imagen_id', 'usuario_id']
        },
        {
            name: 'idx_denuncias_imagenes_estado',
            fields: ['estado']
        }
    ]
});

module.exports = DenunciaImagen;