const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Notificacion = sequelize.define('Notificacion', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    usuario_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'usuarios',
            key: 'id'
        }
    },
    tipo: {
        type: DataTypes.ENUM('comentario', 'valoracion', 'me_interesa', 'nuevo_seguidor', 'denuncia_comentario', 'denuncia_imagen'),
        allowNull: false
    },
    usuario_origen_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'usuarios',
            key: 'id'
        }
    },
    referencia_id: {
        type: DataTypes.INTEGER,
        comment: 'ID del comentario, valoración, publicación o imagen según el tipo'
    },
    leida: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    },
    updated_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    }
}, {
    tableName: 'notificaciones',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
        {
            name: 'idx_notificaciones_usuario_leida',
            fields: ['usuario_id', 'leida', 'created_at']
        }
    ]
});

module.exports = Notificacion;