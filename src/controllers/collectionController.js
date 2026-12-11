const { Op } = require('sequelize');
const { Coleccion, ColeccionPublicacion, Publicacion, Imagen, Usuario, sequelize } = require('../models');
const { getPagination, buildPaginationMeta, buildPageUrl } = require('../utils/pagination');

const FAVORITES_COLLECTION_NAME = 'Favoritos';

const isAjaxRequest = (req) =>
    req.headers['x-requested-with'] === 'XMLHttpRequest' ||
    req.path.startsWith('/api/') ||
    (req.headers.accept && req.headers.accept.includes('application/json'));

// Obtener o crear la colección personal "Favoritos" de un usuario
const getOrCreateFavoritesCollection = async (usuarioId) => {
    let fav = await Coleccion.findOne({
        where: {
            usuario_id: usuarioId,
            nombre: { [Op.iLike]: FAVORITES_COLLECTION_NAME }
        }
    });
    if (!fav) {
        fav = await Coleccion.create({
            usuario_id: usuarioId,
            nombre: FAVORITES_COLLECTION_NAME
        });
    }
    return fav;
};

// Listar todas las colecciones privadas del usuario logueado
const listCollections = async (req, res) => {
    try {
        const usuarioId = req.session.userId;

        const colecciones = await Coleccion.findAll({
            where: { usuario_id: usuarioId },
            order: [['created_at', 'DESC']]
        });

        const coleccionIds = colecciones.map(c => c.id);
        let items = [];
        if (coleccionIds.length > 0) {
            items = await ColeccionPublicacion.findAll({
                where: { coleccion_id: { [Op.in]: coleccionIds } },
                include: [{
                    model: Publicacion,
                    where: { activa: true },
                    required: true,
                    attributes: ['id'],
                    include: [{
                        model: Imagen,
                        as: 'Imagens',
                        attributes: ['url'],
                        separate: true,
                        limit: 1,
                        order: [['orden', 'ASC']]
                    }]
                }],
                order: [['created_at', 'DESC']]
            });
        }

        const statsMap = new Map();
        for (const item of items) {
            const colId = item.coleccion_id;
            const current = statsMap.get(colId) || { count: 0, coverUrl: null };
            current.count += 1;
            if (!current.coverUrl && item.Publicacion && item.Publicacion.Imagens && item.Publicacion.Imagens[0]) {
                current.coverUrl = item.Publicacion.Imagens[0].url;
            }
            statsMap.set(colId, current);
        }

        const coleccionesConStats = colecciones
            .map(c => {
                const stat = statsMap.get(c.id) || { count: 0, coverUrl: null };
                return {
                    ...c.toJSON(),
                    totalPublicaciones: stat.count,
                    coverUrl: stat.coverUrl,
                    esFavoritos: c.nombre.toLowerCase() === FAVORITES_COLLECTION_NAME.toLowerCase()
                };
            })
            .sort((a, b) => (b.esFavoritos ? 1 : 0) - (a.esFavoritos ? 1 : 0));

        res.render('collections/index', {
            title: 'Mis Colecciones y Favoritos',
            colecciones: coleccionesConStats,
            error: req.query.error,
            success: req.query.success,
            user: {
                id: req.session.userId,
                nombre: req.session.userNombre,
                rol: req.session.userRole
            }
        });
    } catch (error) {
        console.error('Error en listCollections:', error);
        res.status(500).send('Error al cargar tus colecciones');
    }
};

// Ver detalle privado de una colección (paginado de a 8)
const viewCollection = async (req, res) => {
    try {
        const coleccionId = Number.parseInt(req.params.id, 10);
        if (Number.isNaN(coleccionId) || coleccionId <= 0) {
            return res.status(404).render('404', { title: 'Colección no encontrada' });
        }

        const coleccion = await Coleccion.findByPk(coleccionId);
        if (!coleccion) {
            return res.status(404).render('404', { title: 'Colección no encontrada' });
        }

        // Solo el propietario puede ver sus colecciones/favoritos
        if (coleccion.usuario_id !== req.session.userId) {
            return res.status(403).send('Esta colección es privada. Solo su propietario puede verla.');
        }

        const { page, limit } = getPagination(req.query.page, 8);
        const totalItems = await ColeccionPublicacion.count({
            where: { coleccion_id: coleccionId },
            include: [{
                model: Publicacion,
                where: { activa: true },
                required: true,
                attributes: []
            }]
        });

        const paginacion = buildPaginationMeta(totalItems, page, limit);
        const effectiveOffset = (paginacion.currentPage - 1) * limit;

        let publicaciones = [];
        if (totalItems > 0) {
            const rows = await ColeccionPublicacion.findAll({
                where: { coleccion_id: coleccionId },
                include: [{
                    model: Publicacion,
                    where: { activa: true },
                    required: true,
                    include: [
                        { model: Imagen, as: 'Imagens', separate: true, limit: 1, order: [['orden', 'ASC']] },
                        { model: Usuario, as: 'Usuario', attributes: ['id', 'nombre', 'avatar'] }
                    ]
                }],
                order: [['created_at', 'DESC']],
                limit,
                offset: effectiveOffset
            });

            publicaciones = rows
                .map(r => (r.Publicacion ? { ...r.Publicacion.toJSON(), guardadoEn: r.created_at } : null))
                .filter(Boolean);
        }

        res.render('collections/view', {
            title: `Colección: ${coleccion.nombre}`,
            coleccion: coleccion.toJSON(),
            esFavoritos: coleccion.nombre.toLowerCase() === FAVORITES_COLLECTION_NAME.toLowerCase(),
            publicaciones,
            paginacion,
            paginacionBaseUrl: `/collections/${coleccion.id}`,
            paginacionQuery: {},
            buildPageUrl,
            user: {
                id: req.session.userId,
                nombre: req.session.userNombre,
                rol: req.session.userRole
            }
        });
    } catch (error) {
        console.error('Error en viewCollection:', error);
        res.status(500).send('Error al cargar la colección');
    }
};

// Crear nueva colección personal
const createCollection = async (req, res) => {
    const ajax = isAjaxRequest(req);
    try {
        const nombre = (req.body.nombre || '').trim();

        if (!nombre) {
            if (ajax) return res.status(400).json({ success: false, error: 'El nombre de la colección es obligatorio' });
            return res.redirect('/collections?error=El nombre de la colección es obligatorio');
        }

        if (nombre.length > 100) {
            if (ajax) return res.status(400).json({ success: false, error: 'El nombre no puede superar los 100 caracteres' });
            return res.redirect('/collections?error=El nombre no puede superar los 100 caracteres');
        }

        const existente = await Coleccion.findOne({
            where: {
                usuario_id: req.session.userId,
                nombre: { [Op.iLike]: nombre }
            }
        });

        if (existente) {
            if (ajax) return res.status(400).json({ success: false, error: 'Ya tienes una colección con ese nombre' });
            return res.redirect('/collections?error=Ya tienes una colección con ese nombre');
        }

        const coleccion = await Coleccion.create({
            usuario_id: req.session.userId,
            nombre
        });

        if (ajax) {
            return res.status(201).json({ success: true, message: 'Colección creada', coleccion });
        }
        return res.redirect(`/collections?success=${encodeURIComponent(`Colección "${nombre}" creada correctamente`)}`);
    } catch (error) {
        console.error('Error en createCollection:', error);
        if (ajax) return res.status(500).json({ success: false, error: 'Error al crear la colección' });
        return res.redirect('/collections?error=Error al crear la colección');
    }
};

// Eliminar una colección propia
const deleteCollection = async (req, res) => {
    try {
        const coleccionId = Number.parseInt(req.params.id, 10);
        const coleccion = await Coleccion.findByPk(coleccionId);

        if (!coleccion) {
            return res.status(404).json({ success: false, error: 'Colección no encontrada' });
        }
        if (coleccion.usuario_id !== req.session.userId) {
            return res.status(403).json({ success: false, error: 'No tienes permiso para eliminar esta colección' });
        }

        await sequelize.transaction(async (t) => {
            await ColeccionPublicacion.destroy({
                where: { coleccion_id: coleccion.id },
                transaction: t
            });
            await coleccion.destroy({ transaction: t });
        });

        res.json({ success: true, message: 'Colección eliminada correctamente' });
    } catch (error) {
        console.error('Error en deleteCollection:', error);
        res.status(500).json({ success: false, error: 'Error al eliminar la colección' });
    }
};

// Guardar una publicación en una colección (sin duplicar en la misma colección)
const addPostToCollection = async (req, res) => {
    try {
        const usuarioId = req.session.userId;
        const publicacionId = Number.parseInt(req.body.publicacion_id, 10);
        const nuevaColeccionNombre = (req.body.nueva_coleccion || '').trim();
        let coleccionId = req.body.coleccion_id;

        if (Number.isNaN(publicacionId) || publicacionId <= 0) {
            return res.status(400).json({ success: false, error: 'Publicación inválida' });
        }

        const publicacion = await Publicacion.findOne({
            where: { id: publicacionId, activa: true }
        });
        if (!publicacion) {
            return res.status(404).json({ success: false, error: 'La publicación no existe o no está disponible' });
        }

        let coleccion = null;
        if (nuevaColeccionNombre) {
            if (nuevaColeccionNombre.length > 100) {
                return res.status(400).json({ success: false, error: 'El nombre de la colección es demasiado largo' });
            }
            coleccion = await Coleccion.findOne({
                where: {
                    usuario_id: usuarioId,
                    nombre: { [Op.iLike]: nuevaColeccionNombre }
                }
            });
            if (!coleccion) {
                coleccion = await Coleccion.create({
                    usuario_id: usuarioId,
                    nombre: nuevaColeccionNombre
                });
            }
        } else {
            const parsedColId = Number.parseInt(coleccionId, 10);
            if (Number.isNaN(parsedColId) || parsedColId <= 0) {
                return res.status(400).json({ success: false, error: 'Debes seleccionar una colección o crear una nueva' });
            }
            coleccion = await Coleccion.findOne({
                where: { id: parsedColId, usuario_id: usuarioId }
            });
            if (!coleccion) {
                return res.status(403).json({ success: false, error: 'Colección no encontrada o sin permisos' });
            }
        }

        const yaGuardada = await ColeccionPublicacion.findOne({
            where: {
                coleccion_id: coleccion.id,
                publicacion_id: publicacion.id
            }
        });

        if (yaGuardada) {
            return res.status(400).json({
                success: false,
                error: `Esta publicación ya está guardada en "${coleccion.nombre}"`
            });
        }

        await ColeccionPublicacion.create({
            coleccion_id: coleccion.id,
            publicacion_id: publicacion.id
        });

        res.json({
            success: true,
            message: `Publicación guardada en "${coleccion.nombre}"`,
            coleccion: coleccion.toJSON()
        });
    } catch (error) {
        console.error('Error en addPostToCollection:', error);
        if (error.name === 'SequelizeUniqueConstraintError') {
            return res.status(400).json({
                success: false,
                error: 'Esta publicación ya está guardada en esa colección'
            });
        }
        res.status(500).json({ success: false, error: 'Error al guardar en la colección' });
    }
};

// Quitar una publicación de una colección
const removePostFromCollection = async (req, res) => {
    try {
        const coleccionId = Number.parseInt(req.params.id, 10);
        const publicacionId = Number.parseInt(req.params.postId, 10);

        const coleccion = await Coleccion.findOne({
            where: { id: coleccionId, usuario_id: req.session.userId }
        });

        if (!coleccion) {
            return res.status(403).json({ success: false, error: 'Colección no encontrada o sin permisos' });
        }

        const deleted = await ColeccionPublicacion.destroy({
            where: {
                coleccion_id: coleccion.id,
                publicacion_id: publicacionId
            }
        });

        if (!deleted) {
            return res.status(404).json({ success: false, error: 'La publicación no estaba en esta colección' });
        }

        res.json({ success: true, message: 'Publicación quitada de la colección' });
    } catch (error) {
        console.error('Error en removePostFromCollection:', error);
        res.status(500).json({ success: false, error: 'Error al quitar de la colección' });
    }
};

// Alternar favorito rápido (colección personal "Favoritos")
const toggleFavorite = async (req, res) => {
    try {
        const usuarioId = req.session.userId;
        const publicacionId = Number.parseInt(req.params.postId, 10);

        if (Number.isNaN(publicacionId) || publicacionId <= 0) {
            return res.status(400).json({ success: false, error: 'Publicación inválida' });
        }

        const publicacion = await Publicacion.findOne({
            where: { id: publicacionId, activa: true }
        });
        if (!publicacion) {
            return res.status(404).json({ success: false, error: 'La publicación no existe' });
        }

        const favCollection = await getOrCreateFavoritesCollection(usuarioId);
        const existing = await ColeccionPublicacion.findOne({
            where: {
                coleccion_id: favCollection.id,
                publicacion_id: publicacion.id
            }
        });

        if (existing) {
            await existing.destroy();
            return res.json({
                success: true,
                isFavorite: false,
                coleccionId: favCollection.id,
                message: 'Publicación quitada de Favoritos'
            });
        }

        await ColeccionPublicacion.create({
            coleccion_id: favCollection.id,
            publicacion_id: publicacion.id
        });

        return res.json({
            success: true,
            isFavorite: true,
            coleccionId: favCollection.id,
            message: 'Publicación guardada en Favoritos'
        });
    } catch (error) {
        console.error('Error en toggleFavorite:', error);
        res.status(500).json({ success: false, error: 'Error al actualizar Favoritos' });
    }
};

module.exports = {
    FAVORITES_COLLECTION_NAME,
    listCollections,
    viewCollection,
    createCollection,
    deleteCollection,
    addPostToCollection,
    removePostFromCollection,
    toggleFavorite
};
