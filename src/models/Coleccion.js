const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Coleccion = sequelize.define('Coleccion', {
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
    nombre: {
        type: DataTypes.STRING(100),
        allowNull: false
    },
    created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    }
}, {
    tableName: 'colecciones',
    timestamps: false,
    indexes: [
        {
            name: 'idx_colecciones_usuario_nombre',
            fields: ['usuario_id', 'nombre']
        }
    ]
});

module.exports = Coleccion;