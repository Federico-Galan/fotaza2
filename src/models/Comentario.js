const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Comentario = sequelize.define('Comentario', {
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
    contenido: {
        type: DataTypes.TEXT,
        allowNull: false,
        validate: {
            len: {
                args: [1, 500],
                msg: 'El comentario debe tener entre 1 y 500 caracteres'
            },
            notEmpty: true
        }
    },
    activo: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    denunciado: {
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
    tableName: 'comentarios',
    timestamps: false,
    indexes: [
        {
            name: 'idx_comentarios_imagen_activo',
            fields: ['imagen_id', 'activo']
        }
    ]
});

module.exports = Comentario;