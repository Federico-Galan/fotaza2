// src/controllers/homeController.js
const { Publicacion, Imagen, Usuario, sequelize } = require('../models');

// Criterio definido para la Home:
// - Máximo 8 tarjetas en la grilla principal.
// - Se reserva preferencia (hasta 5 lugares) para imágenes bien valoradas (>= 3.5) con votos considerables (>= 3 votos).
// - Los lugares restantes (mínimo 3 para balance, o más si hay menos preferentes) se completan con publicaciones recientes fuera de ese grupo.
const TOTAL_HOME_IMAGES = 8;
const MAX_PREFERENTES = 5;
const MIN_VOTOS_CONSIDERABLE = 3;
const MIN_PROMEDIO_BUENA = 3.5;

const showHome = async (req, res) => {
    try {
        const [preferentes] = await sequelize.query(`
            SELECT 
                i.id as imagen_id,
                i.url,
                i.publicacion_id,
                p.titulo,
                u.nombre as autor_nombre,
                ROUND(AVG(v.puntuacion)::numeric, 1) as promedio,
                COUNT(v.id)::int as total_votos
            FROM imagenes i
            INNER JOIN publicaciones p ON i.publicacion_id = p.id
            INNER JOIN usuarios u ON p.usuario_id = u.id
            INNER JOIN valoraciones v ON i.id = v.imagen_id
            WHERE p.activa = true
            GROUP BY i.id, p.id, u.id
            HAVING COUNT(v.id) >= $1 AND AVG(v.puntuacion) >= $2
            ORDER BY promedio DESC, total_votos DESC, p.created_at DESC
            LIMIT $3
        `, {
            bind: [MIN_VOTOS_CONSIDERABLE, MIN_PROMEDIO_BUENA, MAX_PREFERENTES]
        });

        const preferentesConCategoria = preferentes.map(img => ({
            ...img,
            categoria_home: 'destacada'
        }));

        const cuposBalance = TOTAL_HOME_IMAGES - preferentesConCategoria.length;
        const excludedIds = preferentesConCategoria.map(img => img.imagen_id);

        let balanceConCategoria = [];
        if (cuposBalance > 0) {
            const [imagenesBalance] = await sequelize.query(`
                SELECT 
                    i.id as imagen_id,
                    i.url,
                    i.publicacion_id,
                    p.titulo,
                    u.nombre as autor_nombre,
                    ROUND(COALESCE(AVG(v.puntuacion), 0)::numeric, 1) as promedio,
                    COUNT(v.id)::int as total_votos
                FROM imagenes i
                INNER JOIN publicaciones p ON i.publicacion_id = p.id
                INNER JOIN usuarios u ON p.usuario_id = u.id
                LEFT JOIN valoraciones v ON i.id = v.imagen_id
                WHERE p.activa = true
                  AND NOT (i.id = ANY($1::int[]))
                GROUP BY i.id, p.id, u.id
                ORDER BY p.created_at DESC, promedio DESC
                LIMIT $2
            `, {
                bind: [excludedIds, cuposBalance]
            });

            balanceConCategoria = imagenesBalance.map(img => ({
                ...img,
                categoria_home: 'balance'
            }));
        }

        const imagenesParaMostrar = [...preferentesConCategoria, ...balanceConCategoria];
        
        // Obtener imágenes para carrusel
        const [carruselImages] = await sequelize.query(`
            SELECT 
                i.url,
                p.titulo,
                u.nombre as autor_nombre,
                i.publicacion_id
            FROM imagenes i
            INNER JOIN publicaciones p ON i.publicacion_id = p.id
            INNER JOIN usuarios u ON p.usuario_id = u.id
            WHERE p.activa = true
            ORDER BY p.created_at DESC
            LIMIT 3
        `);
        
        // Estadísticas
        const [totalPublicaciones] = await sequelize.query(`SELECT COUNT(*) as count FROM publicaciones WHERE activa = true`);
        const [totalUsuarios] = await sequelize.query(`SELECT COUNT(*) as count FROM usuarios WHERE activo = true`);
        const [totalImagenes] = await sequelize.query(`SELECT COUNT(*) as count FROM imagenes`);
        
        res.render('home', {
            title: 'Fotaza2 - Comunidad de Fotografía',
            imagenesDestacadas: imagenesParaMostrar,
            carruselImages: carruselImages,
            estadisticas: {
                publicaciones: totalPublicaciones[0]?.count || 0,
                usuarios: totalUsuarios[0]?.count || 0,
                imagenes: totalImagenes[0]?.count || 0
            },
            user: req.session.userId ? {
                id: req.session.userId,
                nombre: req.session.userNombre,
                email: req.session.userEmail,
                rol: req.session.userRole
            } : null
        });
        
    } catch (error) {
        console.error('Error en showHome:', error);
        res.render('home', {
            title: 'Fotaza2',
            imagenesDestacadas: [],
            carruselImages: [],
            estadisticas: { publicaciones: 0, usuarios: 0, imagenes: 0 },
            user: null
        });
    }
};

module.exports = { showHome };