const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Publicacion = sequelize.define('Publicacion', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    titulo: {
        type: DataTypes.STRING(200),
        allowNull: false
    },
    descripcion: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    usuario_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'usuarios',
            key: 'id'
        }
    },
    comentarios_abiertos: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    activa: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    desactivada_por_denuncias: {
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
    tableName: 'publicaciones',
    timestamps: false,
    indexes: [
        {
            name: 'idx_publicaciones_activa_created_at',
            fields: ['activa', 'created_at']
        },
        {
            name: 'idx_publicaciones_usuario_created_at',
            fields: ['usuario_id', 'created_at']
        }
    ]
});

module.exports = Publicacion;