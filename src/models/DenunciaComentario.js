const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const DenunciaComentario = sequelize.define('DenunciaComentario', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    comentario_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'comentarios',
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
        type: DataTypes.STRING(200),
        allowNull: false
    },
    created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    }
}, {
    tableName: 'denuncias_comentarios',
    timestamps: false
});

module.exports = DenunciaComentario;