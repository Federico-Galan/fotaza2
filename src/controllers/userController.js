const { Usuario, Publicacion, Imagen, Seguidor, sequelize } = require('../models');
const { Notificacion } = require('../models');
const { Op } = require('sequelize');
const { uploadFile } = require('../services/supabaseStorage');
const { getPagination, buildPaginationMeta, buildPageUrl } = require('../utils/pagination');

// Listar todos los usuarios (paginado de a 8)
const listUsers = async (req, res) => {
    try {
        const { page, limit } = getPagination(req.query.page, 8);
        const totalItems = await Usuario.count({ where: { activo: true } });
        const paginacion = buildPaginationMeta(totalItems, page, limit);
        const effectiveOffset = (paginacion.currentPage - 1) * limit;

        const usuarios = await Usuario.findAll({
            where: { activo: true },
            attributes: ['id', 'nombre', 'email', 'avatar', 'rol', 'created_at'],
            order: [['nombre', 'ASC']],
            limit,
            offset: effectiveOffset
        });

        const userIds = usuarios.map(u => u.id);

        const [seguidoresRows, publicacionesRows, misSeguidosRows] = userIds.length > 0
            ? await Promise.all([
                Seguidor.findAll({
                    where: { seguido_id: { [Op.in]: userIds } },
                    attributes: ['seguido_id', [sequelize.fn('COUNT', sequelize.col('seguidor_id')), 'total']],
                    group: ['seguido_id'],
                    raw: true
                }),
                Publicacion.findAll({
                    where: { usuario_id: { [Op.in]: userIds }, activa: true },
                    attributes: ['usuario_id', [sequelize.fn('COUNT', sequelize.col('id')), 'total']],
                    group: ['usuario_id'],
                    raw: true
                }),
                req.session.userId
                    ? Seguidor.findAll({
                        where: { seguidor_id: req.session.userId, seguido_id: { [Op.in]: userIds } },
                        attributes: ['seguido_id'],
                        raw: true
                    })
                    : Promise.resolve([])
            ])
            : [[], [], []];

        const seguidoresMap = new Map(seguidoresRows.map(r => [r.seguido_id, parseInt(r.total, 10) || 0]));
        const publicacionesMap = new Map(publicacionesRows.map(r => [r.usuario_id, parseInt(r.total, 10) || 0]));
        const followingSet = new Set(misSeguidosRows.map(r => r.seguido_id));

        const usuariosConStats = usuarios.map(usuario => ({
            ...usuario.toJSON(),
            seguidores: seguidoresMap.get(usuario.id) || 0,
            publicaciones: publicacionesMap.get(usuario.id) || 0,
            isFollowing: followingSet.has(usuario.id)
        }));
        
        res.render('users/list', {
            title: 'Explorar Usuarios',
            usuarios: usuariosConStats,
            paginacion,
            paginacionBaseUrl: '/users',
            paginacionQuery: {},
            buildPageUrl,
            user: req.session.userId ? {
                id: req.session.userId,
                nombre: req.session.userNombre,
                rol: req.session.userRole
            } : null
        });
    } catch (error) {
        console.error('Error en listUsers:', error);
        res.status(500).send('Error al cargar usuarios');
    }
};

// Ver perfil de un usuario específico
const viewProfile = async (req, res) => {
    try {
        const usuarioId = parseInt(req.params.id);
        
        if (isNaN(usuarioId)) {
            return res.status(404).render('404', { 
                title: 'Usuario no encontrado',
                user: req.session.userId ? { id: req.session.userId, nombre: req.session.userNombre } : null
            });
        }
        
        const usuario = await Usuario.findByPk(usuarioId, {
            attributes: ['id', 'nombre', 'email', 'bio', 'avatar', 'activo', 'rol', 'created_at', 'publicaciones_bajadas']
        });
        
        if (!usuario || !usuario.activo) {
            return res.status(404).render('404', { 
                title: 'Usuario no encontrado',
                user: req.session.userId ? { id: req.session.userId, nombre: req.session.userNombre } : null
            });
        }
        
        const publicacionesCount = await Publicacion.count({
            where: { usuario_id: usuarioId, activa: true }
        });
        
        const seguidoresCount = await Seguidor.count({
            where: { seguido_id: usuarioId }
        });
        
        const seguidosCount = await Seguidor.count({
            where: { seguidor_id: usuarioId }
        });
        
        let isFollowing = false;
        if (req.session.userId && req.session.userId != usuarioId) {
            const follow = await Seguidor.findOne({
                where: {
                    seguidor_id: req.session.userId,
                    seguido_id: usuarioId
                }
            });
            isFollowing = !!follow;
        }
        
        const publicaciones = await Publicacion.findAll({
            where: { usuario_id: usuarioId, activa: true },
            include: [
                { model: Imagen, as: 'Imagens', limit: 1, required: false },
                { model: Usuario, as: 'Usuario', attributes: ['id', 'nombre', 'avatar'] }
            ],
            order: [['created_at', 'DESC']],
            limit: 12
        });
        
        res.render('users/profile', {
            title: `Perfil de ${usuario.nombre}`,
            profileUser: usuario.toJSON(),
            estadisticas: {
                publicaciones: publicacionesCount,
                seguidores: seguidoresCount,
                seguidos: seguidosCount
            },
            isFollowing: isFollowing,
            publicaciones: publicaciones.map(p => p.toJSON()),
            isOwnProfile: req.session.userId == usuarioId,
            user: req.session.userId ? {
                id: req.session.userId,
                nombre: req.session.userNombre,
                rol: req.session.userRole
            } : null
        });
        
    } catch (error) {
        console.error('Error en viewProfile:', error);
        res.status(500).send('Error al cargar el perfil');
    }
};

// Mostrar formulario de edición
const showEditProfile = async (req, res) => {
    try {
        const usuario = await Usuario.findByPk(req.session.userId, {
            attributes: ['id', 'nombre', 'email', 'bio', 'avatar']
        });
        
        if (!usuario) {
            return res.redirect('/login');
        }
        
        res.render('users/edit', {
            title: 'Editar Perfil',
            usuario: usuario.toJSON(),
            error: req.query.error,
            success: req.query.success,
            user: {
                id: req.session.userId,
                nombre: req.session.userNombre,
                rol: req.session.userRole
            }
        });
    } catch (error) {
        console.error('Error en showEditProfile:', error);
        res.redirect('/?error=Error al cargar el formulario');
    }
};

// Actualizar perfil
const updateProfile = async (req, res) => {
    try {
        const { nombre, bio } = req.body;
        
        const usuario = await Usuario.findByPk(req.session.userId);
        
        if (!usuario) {
            return res.redirect('/login');
        }
        
        const updateData = {};
        
        if (nombre && nombre.trim()) {
            updateData.nombre = nombre.trim();
        }
        
        if (bio !== undefined) {
            updateData.bio = bio.trim() || null;
        }
        
        if (req.file) {
            const result = await uploadFile({
                buffer: req.file.buffer,
                mimetype: req.file.mimetype,
                userId: req.session.userId,
                folder: 'avatars'
            });
            updateData.avatar = result.url;
        }
        
        await usuario.update(updateData);
        
        if (updateData.nombre) {
            req.session.userNombre = updateData.nombre;
        }
        
        res.redirect(`/users/${req.session.userId}?success=Perfil actualizado correctamente`);
        
    } catch (error) {
        console.error('Error en updateProfile:', error);
        res.redirect('/profile/edit?error=Error al actualizar el perfil');
    }
};

// Seguir a un usuario
const followUser = async (req, res) => {
    try {
        const usuarioIdASeguir = parseInt(req.params.id);
        const usuarioActualId = req.session.userId;
        
        if (usuarioActualId === usuarioIdASeguir) {
            return res.status(400).json({
                success: false,
                error: 'No puedes seguirte a ti mismo'
            });
        }
        
        const usuarioExistente = await Usuario.findByPk(usuarioIdASeguir);
        if (!usuarioExistente || !usuarioExistente.activo) {
            return res.status(404).json({
                success: false,
                error: 'El usuario no existe o está desactivado'
            });
        }
        
        const existingFollow = await Seguidor.findOne({
            where: {
                seguidor_id: usuarioActualId,
                seguido_id: usuarioIdASeguir
            }
        });
        
        if (existingFollow) {
            return res.status(400).json({
                success: false,
                error: 'Ya sigues a este usuario'
            });
        }
        
        await Seguidor.create({
            seguidor_id: usuarioActualId,
            seguido_id: usuarioIdASeguir,
            created_at: new Date()
        });

        await Notificacion.create({
        usuario_id: usuarioIdASeguir,
        tipo: 'nuevo_seguidor',
        usuario_origen_id: usuarioActualId,
        referencia_id: usuarioIdASeguir,
        leida: false
        });
        
        res.json({
            success: true,
            message: `Ahora sigues a ${usuarioExistente.nombre}`
        });
        
    } catch (error) {
        console.error('Error en followUser:', error);
        res.status(500).json({
            success: false,
            error: 'Error al seguir al usuario'
        });
    }
};

// Dejar de seguir
const unfollowUser = async (req, res) => {
    try {
        const usuarioIdADejar = parseInt(req.params.id);
        const usuarioActualId = req.session.userId;
        
        const follow = await Seguidor.findOne({
            where: {
                seguidor_id: usuarioActualId,
                seguido_id: usuarioIdADejar
            }
        });
        
        if (!follow) {
            return res.status(400).json({
                success: false,
                error: 'No sigues a este usuario'
            });
        }
        
        await follow.destroy();
        
        res.json({
            success: true,
            message: 'Has dejado de seguir al usuario'
        });
        
    } catch (error) {
        console.error('Error en unfollowUser:', error);
        res.status(500).json({
            success: false,
            error: 'Error al dejar de seguir'
        });
    }
};

// Publicaciones de usuarios que sigo
const followingPosts = async (req, res) => {
    try {
        const usuarioId = req.session.userId;
        
        const following = await Seguidor.findAll({
            where: { seguidor_id: usuarioId },
            attributes: ['seguido_id']
        });
        
        const followingIds = following.map(f => f.seguido_id);
        
        let publicaciones = [];
        
        if (followingIds.length > 0) {
            publicaciones = await Publicacion.findAll({
                where: {
                    usuario_id: { [Op.in]: followingIds },
                    activa: true
                },
                include: [
                    { model: Imagen, as: 'Imagens', limit: 1, required: false },
                    { model: Usuario, as: 'Usuario', attributes: ['id', 'nombre', 'avatar'] }
                ],
                order: [['created_at', 'DESC']]
            });
        }
        
        res.render('users/following-posts', {
            title: 'Publicaciones de usuarios que sigo',
            publicaciones: publicaciones.map(p => p.toJSON()),
            hayPublicaciones: publicaciones.length > 0,
            user: {
                id: req.session.userId,
                nombre: req.session.userNombre,
                rol: req.session.userRole
            }
        });
        
    } catch (error) {
        console.error('Error en followingPosts:', error);
        res.status(500).send('Error al cargar las publicaciones');
    }
};

module.exports = {
    listUsers,
    viewProfile,
    showEditProfile,
    updateProfile,
    followUser,
    unfollowUser,
    followingPosts
};