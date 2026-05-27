const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Seguidor = sequelize.define('Seguidor', {
    seguidor_id: {
        type: DataTypes.INTEGER,
        primaryKey: true
    },
    seguido_id: {
        type: DataTypes.INTEGER,
        primaryKey: true
    },
    created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    }
}, {
    tableName: 'seguidores',
    timestamps: false
});

module.exports = Seguidor;