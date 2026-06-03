const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Valoracion = sequelize.define('Valoracion', {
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
    puntuacion: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: {
            min: 1,
            max: 5
        }
    },
    created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    }
}, {
    tableName: 'valoraciones',
    timestamps: false,  
    indexes: [
        {
            unique: true,
            fields: ['imagen_id', 'usuario_id']
        }
    ]
});

module.exports = Valoracion;