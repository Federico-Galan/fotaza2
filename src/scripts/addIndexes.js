const { sequelize } = require('../models');
require('dotenv').config({ quiet: true });

const INDEX_STATEMENTS = [
    'CREATE INDEX IF NOT EXISTS idx_publicaciones_activa_created_at ON publicaciones (activa, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_publicaciones_usuario_created_at ON publicaciones (usuario_id, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_imagenes_publicacion_id ON imagenes (publicacion_id)',
    'CREATE INDEX IF NOT EXISTS idx_usuarios_activo_nombre ON usuarios (activo, nombre)',
    'CREATE INDEX IF NOT EXISTS idx_comentarios_imagen_activo ON comentarios (imagen_id, activo)',
    'CREATE INDEX IF NOT EXISTS idx_notificaciones_usuario_leida ON notificaciones (usuario_id, leida, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_denuncias_imagenes_estado ON denuncias_imagenes (estado)',
    'CREATE INDEX IF NOT EXISTS idx_colecciones_usuario_nombre ON colecciones (usuario_id, nombre)'
];

async function createIndexes() {
    try {
        await sequelize.authenticate();
        console.log('Conectado a PostgreSQL');

        for (const sql of INDEX_STATEMENTS) {
            await sequelize.query(sql);
            console.log('OK:', sql);
        }

        console.log('Todos los índices fueron creados/verificados correctamente.');
        process.exit(0);
    } catch (error) {
        console.error('Error al crear índices:', error);
        process.exit(1);
    }
}

createIndexes();
