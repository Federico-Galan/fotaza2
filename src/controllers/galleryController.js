const { Publicacion, Imagen, Etiqueta, Usuario, sequelize } = require('../models');
const { Op } = require('sequelize');
const { getPagination, buildPaginationMeta, buildPageUrl } = require('../utils/pagination');

// Mostrar galería con todas las imágenes públicas (paginada de a 8)
const showGallery = async (req, res) => {
    try {
        const { search, etiqueta, orden } = req.query;
        const { page, limit } = getPagination(req.query.page, 8);
        
        let whereConditions = {};
        
        // Filtro de búsqueda por título o descripción
        if (search) {
            whereConditions = {
                [Op.or]: [
                    { titulo: { [Op.iLike]: `%${search}%` } },
                    { descripcion: { [Op.iLike]: `%${search}%` } }
                ]
            };
        }

        const baseWhere = {
            activa: true,
            ...whereConditions
        };

        const etiquetaRequiredInclude = etiqueta ? [{
            model: Etiqueta,
            as: 'Etiqueta',
            where: { nombre: { [Op.iLike]: etiqueta } },
            attributes: [],
            through: { attributes: [] },
            required: true
        }] : [];
        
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

        const totalItems = await Publicacion.count({
            where: baseWhere,
            include: [
                {
                    model: Imagen,
                    as: 'Imagens',
                    attributes: [],
                    required: true
                },
                ...etiquetaRequiredInclude
            ],
            distinct: true,
            col: 'id'
        });

        const paginacion = buildPaginationMeta(totalItems, page, limit);
        const effectiveOffset = (paginacion.currentPage - 1) * limit;

        let publicacionesOrdenadas = [];
        if (totalItems > 0) {
            // Obtener primero los IDs paginados para evitar conflictos de subquery con JOINs
            const idRows = await Publicacion.findAll({
                attributes: ['id'],
                where: baseWhere,
                include: [
                    {
                        model: Imagen,
                        as: 'Imagens',
                        attributes: [],
                        required: true
                    },
                    ...etiquetaRequiredInclude
                ],
                group: ['Publicacion.id'],
                order: orderCondition,
                limit,
                offset: effectiveOffset,
                subQuery: false,
                raw: true
            });

            const ids = idRows.map(r => r.id);
            if (ids.length > 0) {
                const publicaciones = await Publicacion.findAll({
                    where: { id: { [Op.in]: ids } },
                    include: [
                        {
                            model: Imagen,
                            as: 'Imagens',
                            required: true
                        },
                        {
                            model: Etiqueta,
                            as: 'Etiqueta',
                            required: false
                        },
                        {
                            model: Usuario,
                            as: 'Usuario',
                            attributes: ['id', 'nombre', 'avatar']
                        }
                    ]
                });

                const byId = new Map(publicaciones.map(p => [p.id, p.toJSON()]));
                publicacionesOrdenadas = ids.map(id => byId.get(id)).filter(Boolean);
            }
        }
        
        // Obtener todas las etiquetas para el filtro
        const todasEtiquetas = await Etiqueta.findAll({
            order: [['nombre', 'ASC']]
        });
        
        res.render('gallery/index', {
            title: 'Galería',
            publicaciones: publicacionesOrdenadas,
            etiquetas: todasEtiquetas,
            filtros: {
                search: search || '',
                etiqueta: etiqueta || '',
                orden: orden || 'reciente'
            },
            paginacion,
            paginacionBaseUrl: '/gallery',
            paginacionQuery: {
                search: search || '',
                etiqueta: etiqueta || '',
                orden: orden || 'reciente'
            },
            buildPageUrl,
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