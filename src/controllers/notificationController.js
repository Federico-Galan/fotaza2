const { Notificacion, Usuario, Comentario, Imagen, Publicacion, DenunciaComentario } = require('../models');
const { Op } = require('sequelize');

// Obtener todas las notificaciones del usuario actual con detalle de referencia
const getNotifications = async (req, res) => {
    try {
        const usuarioId = req.session.userId;
        
        // Obtener notificaciones 
        const notificaciones = await Notificacion.findAll({
            where: { usuario_id: usuarioId },
            include: [
                {
                    model: Usuario,
                    as: 'usuario_origen',
                    attributes: ['id', 'nombre', 'avatar']
                }
            ],
            order: [['created_at', 'DESC']]
        });

        const notifList = notificaciones.map(n => n.toJSON());

        const commentIds = [...new Set(
            notifList
                .filter(n => (n.tipo === 'comentario' || n.tipo === 'denuncia_comentario') && n.referencia_id)
                .map(n => n.referencia_id)
        )];
        const imageIds = [...new Set(
            notifList
                .filter(n => (n.tipo === 'valoracion' || n.tipo === 'me_interesa') && n.referencia_id)
                .map(n => n.referencia_id)
        )];
        const postIds = [...new Set(
            notifList
                .filter(n => n.tipo === 'denuncia_imagen' && n.referencia_id)
                .map(n => n.referencia_id)
        )];

        const [comentariosRows, imagenesRows, publicacionesRows] = await Promise.all([
            commentIds.length > 0
                ? Comentario.findAll({
                    where: { id: { [Op.in]: commentIds } },
                    include: [
                        { model: Usuario, as: 'Usuario', attributes: ['id', 'nombre'] },
                        {
                            model: Imagen,
                            as: 'Imagen',
                            attributes: ['id', 'publicacion_id'],
                            include: [{ model: Publicacion, as: 'Publicacion', attributes: ['id', 'titulo'] }]
                        },
                        {
                            model: DenunciaComentario,
                            attributes: ['motivo', 'created_at']
                        }
                    ]
                })
                : Promise.resolve([]),
            imageIds.length > 0
                ? Imagen.findAll({
                    where: { id: { [Op.in]: imageIds } },
                    attributes: ['id', 'publicacion_id'],
                    include: [{ model: Publicacion, as: 'Publicacion', attributes: ['id', 'titulo'] }]
                })
                : Promise.resolve([]),
            postIds.length > 0
                ? Publicacion.findAll({
                    where: { id: { [Op.in]: postIds } },
                    attributes: ['id', 'titulo']
                })
                : Promise.resolve([])
        ]);

        const commentMap = new Map(comentariosRows.map(c => [c.id, c.toJSON()]));
        const imageMap = new Map(imagenesRows.map(i => [i.id, i.toJSON()]));
        const postMap = new Map(publicacionesRows.map(p => [p.id, p.toJSON()]));

        const notificacionesEnriquecidas = notifList.map(n => {
            let detalle = null;

            if ((n.tipo === 'comentario' || n.tipo === 'denuncia_comentario') && n.referencia_id) {
                const com = commentMap.get(n.referencia_id);
                if (com) {
                    const pub = com.Imagen && com.Imagen.Publicacion ? com.Imagen.Publicacion : null;
                    const motivos = (com.DenunciaComentarios || []).map(d => d.motivo).filter(Boolean);
                    detalle = {
                        eliminado: false,
                        comentarioTexto: com.contenido,
                        comentarioAutor: com.Usuario ? com.Usuario.nombre : 'Usuario',
                        motivoDenuncia: motivos.length > 0 ? motivos.join(' / ') : null,
                        publicacionId: pub ? pub.id : null,
                        publicacionTitulo: pub ? pub.titulo : null,
                        postUrl: pub ? `/posts/${pub.id}` : null,
                        actionUrl: n.tipo === 'denuncia_comentario' ? '/my-reported-comments' : (pub ? `/posts/${pub.id}` : null)
                    };
                } else {
                    detalle = {
                        eliminado: true,
                        actionUrl: n.tipo === 'denuncia_comentario' ? '/my-reported-comments' : null
                    };
                }
            } else if ((n.tipo === 'valoracion' || n.tipo === 'me_interesa') && n.referencia_id) {
                const img = imageMap.get(n.referencia_id);
                const pub = img && img.Publicacion ? img.Publicacion : null;
                detalle = {
                    publicacionId: pub ? pub.id : null,
                    publicacionTitulo: pub ? pub.titulo : null,
                    postUrl: pub ? `/posts/${pub.id}` : null,
                    actionUrl: n.tipo === 'me_interesa' ? '/my-interests' : (pub ? `/posts/${pub.id}` : null)
                };
            } else if (n.tipo === 'denuncia_imagen' && n.referencia_id) {
                const pub = postMap.get(n.referencia_id);
                detalle = {
                    publicacionId: pub ? pub.id : n.referencia_id,
                    publicacionTitulo: pub ? pub.titulo : null,
                    postUrl: `/posts/${pub ? pub.id : n.referencia_id}`,
                    actionUrl: '/admin/reports'
                };
            } else if (n.tipo === 'nuevo_seguidor' && n.usuario_origen_id) {
                detalle = {
                    actionUrl: `/users/${n.usuario_origen_id}`
                };
            }

            return { ...n, detalle };
        });
        
        // Contar no leídas
        const noLeidasCount = await Notificacion.count({
            where: {
                usuario_id: usuarioId,
                leida: false
            }
        });
        
        res.render('notifications/index', {
            title: 'Mis Notificaciones',
            notificaciones: notificacionesEnriquecidas,
            noLeidasCount: noLeidasCount,
            user: {
                id: req.session.userId,
                nombre: req.session.userNombre,
                rol: req.session.userRole
            }
        });
        
    } catch (error) {
        console.error('Error en getNotifications:', error);
        res.status(500).send('Error al cargar notificaciones');
    }
};

// Marcar una notificación como leída 
const markAsRead = async (req, res) => {
    try {
        const notificacionId = req.params.id;
        const usuarioId = req.session.userId;
        
        const notificacion = await Notificacion.findOne({
            where: {
                id: notificacionId,
                usuario_id: usuarioId
            }
        });
        
        if (!notificacion) {
            return res.status(404).json({
                success: false,
                error: 'Notificación no encontrada'
            });
        }
        
        await notificacion.update({ leida: true });
        
        res.json({
            success: true,
            message: 'Notificación marcada como leída'
        });
        
    } catch (error) {
        console.error('Error en markAsRead:', error);
        res.status(500).json({
            success: false,
            error: 'Error al marcar como leída'
        });
    }
};

// Marcar todas las notificaciones como leídas
const markAllAsRead = async (req, res) => {
    try {
        const usuarioId = req.session.userId;
        
        await Notificacion.update(
            { leida: true },
            {
                where: {
                    usuario_id: usuarioId,
                    leida: false
                }
            }
        );
        
        if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
            return res.json({
                success: true,
                message: 'Todas las notificaciones marcadas como leídas'
            });
        }
        
        res.redirect('/notifications');
        
    } catch (error) {
        console.error('Error en markAllAsRead:', error);
        res.status(500).json({
            success: false,
            error: 'Error al marcar todas como leídas'
        });
    }
};

// Obtener contador de notificaciones no leídas (para el navbar)
const getUnreadCount = async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.json({ count: 0 });
        }
        
        const count = await Notificacion.count({
            where: {
                usuario_id: req.session.userId,
                leida: false
            }
        });
        
        res.json({ count: count });
        
    } catch (error) {
        console.error('Error en getUnreadCount:', error);
        res.json({ count: 0 });
    }
};

module.exports = {
    getNotifications,
    markAsRead,
    markAllAsRead,
    getUnreadCount
};