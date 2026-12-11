const { Publicacion, Imagen, Etiqueta, Usuario, sequelize } = require('../models');
const { Op } = require('sequelize');

// Mostrar galería con todas las imágenes públicas
const showGallery = async (req, res) => {
    try {
        const { search, etiqueta, orden } = req.query;
        
        let whereConditions = {};
        let includeConditions = [];
        
        // Filtro de búsqueda por título o descripción
        if (search) {
            whereConditions = {
                [Op.or]: [
                    { titulo: { [Op.iLike]: `%${search}%` } },
                    { descripcion: { [Op.iLike]: `%${search}%` } }
                ]
            };
        }
        
        // Filtro por etiqueta
        if (etiqueta) {
            includeConditions.push({
                model: Etiqueta,
                as: 'Etiqueta',
                where: { nombre: { [Op.iLike]: etiqueta } },
                required: true
            });
        } else {
            includeConditions.push({
                model: Etiqueta,
                as: 'Etiqueta',
                required: false
            });
        }
        
        // Configurar ordenamiento
        let orderCondition = [['created_at', 'DESC']];
        if (orden === 'valoracion') {
            orderCondition = [
                [
                    sequelize.literal(`(
                        SELECT COALESCE(AVG(v.puntuacion), 0)
                        FROM valoraciones v
                        INNER JOIN imagenes img ON v.imagen_id = img.id
                        WHERE img.publicacion_id = "Publicacion"."id"
                    )`),
                    'DESC'
                ],
                ['created_at', 'DESC']
            ];
        } else if (orden === 'antiguo') {
            orderCondition = [['created_at', 'ASC']];
        }
        
        // Obtener publicaciones activas
        const publicaciones = await Publicacion.findAll({
            where: {
                activa: true,
                ...whereConditions
            },
            include: [
                {
                    model: Imagen,
                    as: 'Imagens',
                    required: true
                },
                ...includeConditions,
                {
                    model: Usuario,
                    as: 'Usuario',
                    attributes: ['id', 'nombre', 'avatar']
                }
            ],
            order: orderCondition
        });
        
        // Obtener todas las etiquetas para el filtro
        const todasEtiquetas = await Etiqueta.findAll({
            order: [['nombre', 'ASC']]
        });
        
        res.render('gallery/index', {
            title: 'Galería',
            publicaciones: publicaciones.map(p => p.toJSON()),
            etiquetas: todasEtiquetas,
            filtros: {
                search: search || '',
                etiqueta: etiqueta || '',
                orden: orden || 'reciente'
            },
            user: req.session.userId ? {
                id: req.session.userId,
                nombre: req.session.userNombre,
                email: req.session.userEmail,
                rol: req.session.userRole
            } : null
        });
    } catch (error) {
        console.error('Error en galería:', error);
        res.status(500).send('Error al cargar la galería');
    }
};

// Ver detalle de imagen específica (opcional)
const viewImage = async (req, res) => {
    try {
        const imagen = await Imagen.findByPk(req.params.id, {
            include: [
                {
                    model: Publicacion,
                    include: [
                        { model: Usuario, as: 'Usuario' },
                        { model: Etiqueta, as: 'Etiqueta' }
                    ]
                }
            ]
        });
        
        if (!imagen || !imagen.Publicacion || !imagen.Publicacion.activa) {
            return res.status(404).render('404', { title: 'Imagen no encontrada' });
        }

        return res.redirect(`/posts/${imagen.publicacion_id}`);
    } catch (error) {
        console.error(error);
        res.status(500).send('Error al cargar la imagen');
    }
};

module.exports = {
    showGallery,
    viewImage
};