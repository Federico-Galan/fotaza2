const { Notificacion, Usuario } = require('../models');
const { Op } = require('sequelize');

// Obtener todas las notificaciones del usuario actual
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
        
        // Contar no leídas
        const noLeidasCount = await Notificacion.count({
            where: {
                usuario_id: usuarioId,
                leida: false
            }
        });
        
        res.render('notifications/index', {
            title: 'Mis Notificaciones',
            notificaciones: notificaciones.map(n => n.toJSON()),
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