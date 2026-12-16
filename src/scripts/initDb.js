const bcrypt = require('bcrypt');
const { Client } = require('pg');
require('dotenv').config({ quiet: true });
const { sequelize, Etiqueta, Usuario } = require('../models');

async function ensureDatabaseExists() {
    // En entornos cloud (DATABASE_URL) la base ya viene creada
    if (process.env.DATABASE_URL) return;

    const dbName = process.env.DB_NAME;
    const dbUser = process.env.DB_USER;
    const dbPassword = process.env.DB_PASSWORD;

    if (!dbName || !dbUser || typeof dbPassword !== 'string') {
        throw new Error(
            'Faltan variables de entorno en .env (DB_NAME, DB_USER, DB_PASSWORD o DATABASE_URL). Configura .env antes de ejecutar npm run db:init.'
        );
    }

    const client = new Client({
        host: process.env.DB_HOST || 'localhost',
        port: Number.parseInt(process.env.DB_PORT, 10) || 5432,
        user: dbUser,
        password: dbPassword,
        database: 'postgres',
        ssl: process.env.DB_SSL === 'true' ? { require: true, rejectUnauthorized: false } : undefined
    });

    try {
        await client.connect();
        const result = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
        if (result.rowCount === 0) {
            const safeDbName = dbName.replace(/"/g, '""');
            await client.query(`CREATE DATABASE "${safeDbName}"`);
            console.log(`✅ Base de datos "${dbName}" creada automáticamente`);
        }
    } finally {
        await client.end().catch(() => {});
    }
}

async function initDatabase() {
    try {
        await ensureDatabaseExists();

        // Probar conexión
        await sequelize.authenticate();
        console.log('✅ Conexión a PostgreSQL establecida correctamente');
        
        // Sincronizar todos los modelos (crea las tablas)
        await sequelize.sync({ force: true });
        console.log('✅ Base de datos sincronizada correctamente');
        
        // Crear etiquetas de ejemplo
        const etiquetasEjemplo = ['naturaleza', 'paisaje', 'retrato', 'urbano', 'deportes'];
        for (const nombre of etiquetasEjemplo) {
            await Etiqueta.create({ nombre });
        }
        console.log('✅ Etiquetas de ejemplo creadas');

        // Crear usuarios de prueba documentados en README.md
        const passwordHash = await bcrypt.hash('123456', 10);
        const usuariosPrueba = [
            { nombre: 'Administrador', email: 'admin@gmail.com', rol: 'admin' },
            { nombre: 'Validador', email: 'validador@gmail.com', rol: 'validador' },
            { nombre: 'Usuario Pruebas', email: 'usuario@pruebas.com', rol: 'usuario' },
            { nombre: 'Prueba 2', email: 'prueba2@gmail.com', rol: 'usuario' }
        ];

        for (const u of usuariosPrueba) {
            await Usuario.create({
                nombre: u.nombre,
                email: u.email,
                password: passwordHash,
                rol: u.rol,
                activo: true,
                publicaciones_bajadas: 0
            });
        }
        console.log('✅ Usuarios de prueba creados (admin, validador y 2 usuarios)');
        
        console.log('\n🎉 Base de datos inicializada con éxito!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Error al inicializar la base de datos:', error);
        process.exit(1);
    }
}

initDatabase();