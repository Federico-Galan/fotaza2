const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Imagen = sequelize.define('Imagen', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    publicacion_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'publicaciones',
            key: 'id'
        }
    },
    url: {
        type: DataTypes.STRING(500),
        allowNull: false
    },
    licencia: {
        type: DataTypes.ENUM('copyright', 'sin_copyright'),
        allowNull: false
    },
    marca_agua_texto: {
        type: DataTypes.STRING(200),
        allowNull: true
    },
    orden: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    }
}, {
    tableName: 'imagenes',
    timestamps: false,
    indexes: [
        {
            name: 'idx_imagenes_publicacion_id',
            fields: ['publicacion_id']
        }
    ]
});

module.exports = Imagen;