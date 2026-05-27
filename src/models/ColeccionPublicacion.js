const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const ColeccionPublicacion = sequelize.define('ColeccionPublicacion', {
    coleccion_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        references: {
            model: 'colecciones',
            key: 'id'
        }
    },
    publicacion_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        references: {
            model: 'publicaciones',
            key: 'id'
        }
    },
    created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    }
}, {
    tableName: 'colecciones_publicaciones',
    timestamps: false
});

module.exports = ColeccionPublicacion;