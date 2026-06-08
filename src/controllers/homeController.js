// src/controllers/homeController.js
const { Publicacion, Imagen, Usuario, sequelize } = require('../models');

const showHome = async (req, res) => {
    try {
        const [imagenesDestacadas] = await sequelize.query(`
            SELECT 
                i.id as imagen_id,
                i.url,
                i.publicacion_id,
                p.titulo,
                u.nombre as autor_nombre,
                ROUND(COALESCE(AVG(v.puntuacion), 0)::numeric, 1) as promedio,
                COUNT(v.id) as total_votos
            FROM imagenes i
            INNER JOIN publicaciones p ON i.publicacion_id = p.id
            INNER JOIN usuarios u ON p.usuario_id = u.id
            LEFT JOIN valoraciones v ON i.id = v.imagen_id
            WHERE p.activa = true
            GROUP BY i.id, p.id, u.id
            ORDER BY promedio DESC, total_votos DESC, p.created_at DESC
            LIMIT 8
        `);
        
        // Si no hay imágenes con valoraciones, mostrar las más recientes
        let imagenesParaMostrar = imagenesDestacadas;
        
        if (imagenesDestacadas.length === 0) {
            const [imagenesRecientes] = await sequelize.query(`
                SELECT 
                    i.id as imagen_id,
                    i.url,
                    i.publicacion_id,
                    p.titulo,
                    u.nombre as autor_nombre,
                    0.0 as promedio,
                    0 as total_votos
                FROM imagenes i
                INNER JOIN publicaciones p ON i.publicacion_id = p.id
                INNER JOIN usuarios u ON p.usuario_id = u.id
                WHERE p.activa = true
                ORDER BY p.created_at DESC
                LIMIT 8
            `);
            imagenesParaMostrar = imagenesRecientes;
        }
        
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