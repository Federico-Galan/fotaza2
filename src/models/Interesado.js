const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Interesado = sequelize.define('Interesado', {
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
    usuario_interesado_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'usuarios',
            key: 'id'
        }
    },
    mensaje: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    leido: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    version_sin_marca_disponible: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    url_sin_marca: {
        type: DataTypes.STRING(500),
        allowNull: true
    },
    created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    }
}, {
    tableName: 'interesados',
    timestamps: false,
    indexes: [
        {
            unique: true,
            fields: ['imagen_id', 'usuario_interesado_id']
        }
    ]
});

module.exports = Interesado;