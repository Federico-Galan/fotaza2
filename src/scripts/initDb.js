const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const { Client } = require('pg');
require('dotenv').config({ quiet: true });
const {
    sequelize,
    Etiqueta,
    Usuario,
    Publicacion,
    Imagen,
    Valoracion,
    Comentario,
    Seguidor,
    Coleccion,
    ColeccionPublicacion,
    Interesado
} = require('../models');

async function ensureDatabaseExists() {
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

const fileExistsInPublic = (relUrl) => {
    const cleanRel = relUrl.replace(/^\/+/, '');
    return fs.existsSync(path.join(__dirname, '../../public', cleanRel));
};

async function initDatabase() {
    try {
        await ensureDatabaseExists();

        await sequelize.authenticate();
        console.log('✅ Conexión a PostgreSQL establecida correctamente');

        await sequelize.sync({ force: true });
        console.log('✅ Base de datos sincronizada correctamente');

        // 1. Etiquetas iniciales
        const etiquetasMap = new Map();
        const etiquetasEjemplo = ['naturaleza', 'paisaje', 'retrato', 'urbano', 'deportes', 'arquitectura', 'fauna'];
        for (const nombre of etiquetasEjemplo) {
            const et = await Etiqueta.create({ nombre });
            etiquetasMap.set(nombre, et);
        }
        console.log('✅ Etiquetas de ejemplo creadas');

        // 2. Usuarios de prueba (coinciden con README.md)
        const passwordHash = await bcrypt.hash('123456', 10);
        const avatarEjemplo = '/uploads/avatars/avatar_5_1780670055433-697036578.png';
        const usuariosSeed = [
            {
                nombre: 'Administrador',
                email: 'admin@gmail.com',
                rol: 'admin',
                bio: 'Administrador de la comunidad Fotaza2.',
                avatar: fileExistsInPublic(avatarEjemplo) ? avatarEjemplo : null
            },
            { nombre: 'Validador', email: 'validador@gmail.com', rol: 'validador', bio: 'Moderador y validador de contenidos.' },
            {
                nombre: 'Usuario Pruebas',
                email: 'usuario@pruebas.com',
                rol: 'usuario',
                bio: 'Fotógrafo aficionado de paisajes y naturaleza.'
            },
            { nombre: 'Prueba 2', email: 'prueba2@gmail.com', rol: 'usuario', bio: 'Explorando fotografía urbana y retratos.' }
        ];

        const users = [];
        for (const u of usuariosSeed) {
            users.push(await Usuario.create({
                nombre: u.nombre,
                email: u.email,
                password: passwordHash,
                bio: u.bio,
                avatar: u.avatar || null,
                rol: u.rol,
                activo: true,
                publicaciones_bajadas: 0
            }));
        }
        const [admin, validador, user1, user2] = users;
        console.log('✅ Usuarios de prueba creados');

        // 3. Publicaciones con las 15 imágenes existentes en public/uploads/ (9 posts -> activa paginación de 8)
        const now = Date.now();
        const publicacionesSeed = [
            {
                titulo: 'Atardecer en la montaña',
                descripcion: 'Captura en alta definición al caer la tarde.',
                usuario: user1,
                tags: ['naturaleza', 'paisaje'],
                horasAtras: 24,
                imagenes: [
                    { url: '/uploads/1780180266914-708630487.jpg', licencia: 'sin_copyright' },
                    { url: '/uploads/1780180396585-613452301.jpg', licencia: 'sin_copyright' }
                ]
            },
            {
                titulo: 'Horizonte dorado',
                descripcion: 'Colección protegida con marca de agua de autor.',
                usuario: user1,
                tags: ['paisaje', 'naturaleza'],
                horasAtras: 22,
                imagenes: [
                    { url: '/uploads/wm_1780180788578-877812055.jpg', licencia: 'copyright', marca: '© Usuario Pruebas' },
                    { url: '/uploads/wm_1780181603755-155796941.jpg', licencia: 'copyright', marca: '© Usuario Pruebas' }
                ]
            },
            {
                titulo: 'Arquitectura y ciudad',
                descripcion: 'Recorrido urbano por edificios y calles.',
                usuario: user2,
                tags: ['urbano', 'arquitectura'],
                horasAtras: 20,
                imagenes: [
                    { url: '/uploads/1780180448379-929382297.jpg', licencia: 'sin_copyright' },
                    { url: '/uploads/1780180492917-128227629.jpg', licencia: 'sin_copyright' }
                ]
            },
            {
                titulo: 'Galería protegida — Serie Norte',
                descripcion: 'Fotografías con licencia copyright disponibles bajo solicitud.',
                usuario: user2,
                tags: ['paisaje', 'retrato'],
                horasAtras: 18,
                imagenes: [
                    { url: '/uploads/wm_1780497728375-715085140.jpg', licencia: 'copyright', marca: '© Prueba 2' },
                    { url: '/uploads/wm_1780497728378-931968423.jpg', licencia: 'copyright', marca: '© Prueba 2' }
                ]
            },
            {
                titulo: 'Reflejos naturales',
                descripcion: 'Capturas optimizadas al aire libre.',
                usuario: user1,
                tags: ['naturaleza', 'fauna'],
                horasAtras: 16,
                imagenes: [
                    { url: '/uploads/opt_1780258362209-848933506.jpg', licencia: 'sin_copyright' }
                ]
            },
            {
                titulo: 'Luz de estudio y calle',
                descripcion: 'Pruebas de contraste y composición.',
                usuario: user2,
                tags: ['retrato', 'urbano'],
                horasAtras: 14,
                imagenes: [
                    { url: '/uploads/opt_1780527547518-128838164.jpg', licencia: 'sin_copyright' }
                ]
            },
            {
                titulo: 'Edición exclusiva con copyright',
                descripcion: 'Imagen protegida con marca de agua personalizada.',
                usuario: user1,
                tags: ['deportes', 'urbano'],
                horasAtras: 12,
                imagenes: [
                    { url: '/uploads/wm_1780526961300-666494786.jpg', licencia: 'copyright', marca: '© Fotaza2 Pro' }
                ]
            },
            {
                titulo: 'Instantáneas de viaje',
                descripcion: 'Postal libre de derechos para la comunidad.',
                usuario: validador,
                tags: ['paisaje', 'naturaleza'],
                horasAtras: 10,
                imagenes: [
                    { url: '/uploads/opt_1780672441525-980159696.jpg', licencia: 'sin_copyright' }
                ]
            },
            {
                titulo: 'Caminos del sur — Serie protegida',
                descripcion: 'Fotografías de autor con marca de agua.',
                usuario: admin,
                tags: ['paisaje', 'fauna'],
                horasAtras: 4,
                imagenes: [
                    { url: '/uploads/wm_1780497728379-530160292.jpg', licencia: 'copyright', marca: '© Fotaza2' },
                    { url: '/uploads/wm_1780497728380-695955378.jpg', licencia: 'copyright', marca: '© Fotaza2' },
                    { url: '/uploads/wm_1780668757629-209543151.jpg', licencia: 'copyright', marca: '© Fotaza2' }
                ]
            }
        ];

        const createdImagenes = [];
        const createdPosts = [];

        for (const item of publicacionesSeed) {
            const imgsValidas = item.imagenes.filter(img => fileExistsInPublic(img.url));
            if (imgsValidas.length === 0) continue;

            const fecha = new Date(now - item.horasAtras * 3600 * 1000);
            const pub = await Publicacion.create({
                titulo: item.titulo,
                descripcion: item.descripcion,
                usuario_id: item.usuario.id,
                comentarios_abiertos: true,
                activa: true,
                created_at: fecha,
                updated_at: fecha
            });
            createdPosts.push(pub);

            for (let idx = 0; idx < imgsValidas.length; idx++) {
                const imgData = imgsValidas[idx];
                const img = await Imagen.create({
                    publicacion_id: pub.id,
                    url: imgData.url,
                    licencia: imgData.licencia,
                    marca_agua_texto: imgData.marca || null,
                    orden: idx,
                    created_at: fecha
                });
                createdImagenes.push({ img, ownerId: item.usuario.id });
            }

            for (const tagName of item.tags) {
                const tag = etiquetasMap.get(tagName);
                if (tag) await pub.addEtiqueta(tag);
            }
        }
        console.log(`✅ ${createdPosts.length} publicaciones y ${createdImagenes.length} imágenes de uploads/ asociadas`);

        // 4. Valoraciones de ejemplo (para activar "⭐ Top valorada" y balance en Home)
        if (createdImagenes.length >= 2) {
            const primera = createdImagenes[0].img;
            const segunda = createdImagenes[2] ? createdImagenes[2].img : createdImagenes[1].img;

            for (const voter of [admin, validador, user2]) {
                if (voter.id !== createdImagenes[0].ownerId) {
                    await Valoracion.create({ imagen_id: primera.id, usuario_id: voter.id, puntuacion: 5 });
                }
            }
            for (const voter of [admin, validador, user1]) {
                if (voter.id !== createdImagenes[2]?.ownerId) {
                    await Valoracion.create({ imagen_id: segunda.id, usuario_id: voter.id, puntuacion: 4 });
                }
            }
        }

        // 5. Comentario, seguimiento, colección y solicitud "Me interesa" de ejemplo
        if (createdImagenes.length > 0) {
            await Comentario.create({
                imagen_id: createdImagenes[0].img.id,
                usuario_id: user2.id,
                contenido: '¡Excelente composición y colores!',
                activo: true,
                denunciado: false
            });
        }

        await Seguidor.create({ seguidor_id: user1.id, seguido_id: user2.id });
        await Seguidor.create({ seguidor_id: user2.id, seguido_id: user1.id });

        if (createdPosts.length >= 2) {
            const colFav = await Coleccion.create({ usuario_id: user1.id, nombre: 'Favoritos' });
            const colPaisajes = await Coleccion.create({ usuario_id: user1.id, nombre: 'Paisajes' });
            await ColeccionPublicacion.create({ coleccion_id: colFav.id, publicacion_id: createdPosts[2].id });
            await ColeccionPublicacion.create({ coleccion_id: colPaisajes.id, publicacion_id: createdPosts[0].id });
        }

        const copyrightImg = createdImagenes.find(x => x.img.licencia === 'copyright' && x.ownerId === user1.id);
        const wfUrl = '/uploads/watermark-free/wf_1780868417858-856901787.png';
        if (copyrightImg) {
            await Interesado.create({
                imagen_id: copyrightImg.img.id,
                usuario_interesado_id: user2.id,
                mensaje: 'Hola, me interesa adquirir esta foto en alta resolución sin marca de agua.',
                leido: false,
                version_sin_marca_disponible: fileExistsInPublic(wfUrl),
                url_sin_marca: fileExistsInPublic(wfUrl) ? wfUrl : null
            });
        }

        console.log('✅ Datos de ejemplo (valoraciones, comentarios, seguidores, colecciones e intereses) creados');
        console.log('\n🎉 Base de datos inicializada con éxito!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Error al inicializar la base de datos:', error);
        process.exit(1);
    }
}

initDatabase();
