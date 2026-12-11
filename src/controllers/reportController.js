const { DenunciaImagen, Imagen, Publicacion, Usuario, Denuncia, Notificacion } = require('../models');
const { sequelize } = require('../models');

// Denunciar una imagen
const reportImage = async (req, res) => {
    try {
        const imagenId = req.params.imagenId;
        const usuarioId = req.session.userId;
        const { motivo, descripcion } = req.body;
        
        if (!motivo || motivo.trim().length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Debes proporcionar un motivo para la denuncia'
            });
        }
        
        // Verificar que la imagen existe
        const imagen = await Imagen.findByPk(imagenId, {
            include: [{ model: Publicacion, as: 'Publicacion' }]
        });
        
        if (!imagen) {
            return res.status(404).json({
                success: false,
                error: 'La imagen no existe'
            });
        }
        
        // No se puede denunciar la propia imagen
        if (imagen.Publicacion.usuario_id === usuarioId) {
            return res.status(403).json({
                success: false,
                error: 'No puedes denunciar tu propia imagen'
            });
        }
        
        // Verificar si ya denunció esta imagen
        const denunciaExistente = await DenunciaImagen.findOne({
            where: {
                imagen_id: imagenId,
                usuario_id: usuarioId
            }
        });
        
        if (denunciaExistente) {
            return res.status(400).json({
                success: false,
                error: 'Ya has denunciado esta imagen anteriormente'
            });
        }
        
        // Crear la denuncia
        const denuncia = await DenunciaImagen.create({
            imagen_id: imagenId,
            usuario_id: usuarioId,
            motivo: motivo.trim(),
            descripcion: descripcion || null,
            estado: 'pendiente'
        });
        
        // Contar cuántas denuncias tiene esta imagen
        const cantidadDenuncias = await DenunciaImagen.count({
            where: {
                imagen_id: imagenId,
                estado: 'pendiente'
            }
        });
              
        // Si alcanza 3 denuncias pendientes, notificar a validadores y administradores
        if (cantidadDenuncias === 3) {
            try {
                const moderadores = await Usuario.findAll({
                    where: { rol: ['validador', 'admin'], activo: true },
                    attributes: ['id']
                });
                for (const mod of moderadores) {
                    await Notificacion.create({
                        usuario_id: mod.id,
                        tipo: 'denuncia_imagen',
                        usuario_origen_id: usuarioId,
                        referencia_id: imagen.publicacion_id,
                        leida: false
                    });
                }
            } catch (notifError) {
                console.error('Error al notificar validadores:', notifError.message);
            }
        }
        
        res.json({
            success: true,
            message: 'Imagen denunciada correctamente. Será revisada por un validador.',
            cantidadDenuncias: cantidadDenuncias,
            requiereRevision: cantidadDenuncias >= 3
        });
        
    } catch (error) {
        console.error('Error al denunciar imagen:', error);
        
        if (error.name === 'SequelizeUniqueConstraintError') {
            return res.status(400).json({
                success: false,
                error: 'Ya has denunciado esta imagen anteriormente'
            });
        }
        
        res.status(500).json({
            success: false,
            error: 'Error al denunciar la imagen'
        });
    }
};

// Obtener denuncias pendientes (para validador y admin)
const getPendingReports = async (req, res) => {
    try {
        // Verificar permisos - validadores y admin pueden acceder
        const userRole = req.session.userRole;
        if (userRole !== 'validador' && userRole !== 'admin') {
            return res.status(403).send('No tienes permiso para acceder a esta sección. Solo validadores y administradores pueden acceder.');
        }
        
        const denuncias = await DenunciaImagen.findAll({
            where: { estado: 'pendiente' },
            include: [
                {
                    model: Imagen,
                    as: 'Imagen',
                    include: [
                        { 
                            model: Publicacion,
                            as: 'Publicacion',
                            include: [
                                { model: Usuario, as: 'Usuario', attributes: ['id', 'nombre', 'email'] },
                                { model: Imagen, as: 'Imagens' }
                            ]
                        }
                    ]
                },
                { model: Usuario, as: 'Usuario', attributes: ['id', 'nombre'] }
            ],
            order: [['created_at', 'ASC']]
        });
        
        // Agrupar por publicación
        const publicacionesConDenuncias = {};
        denuncias.forEach(denuncia => {
            if (denuncia.Imagen && denuncia.Imagen.Publicacion) {
                const publicacionId = denuncia.Imagen.Publicacion.id;
                if (!publicacionesConDenuncias[publicacionId]) {
                    publicacionesConDenuncias[publicacionId] = {
                        publicacion: denuncia.Imagen.Publicacion,
                        denuncias: []
                    };
                }
                publicacionesConDenuncias[publicacionId].denuncias.push(denuncia);
            }
        });
        
        res.render('admin/reports', {
            title: 'Panel de Validación - Denuncias Pendientes',
            publicacionesConDenuncias: Object.values(publicacionesConDenuncias),
            user: {
                id: req.session.userId,
                nombre: req.session.userNombre,
                rol: req.session.userRole
            }
        });
        
    } catch (error) {
        console.error('Error al obtener denuncias:', error);
        res.status(500).send('Error al cargar denuncias');
    }
};

// Aprobar denuncia (dar de baja la publicación)
const approveReport = async (req, res) => {
    try {
        const publicacionId = req.params.publicacionId;
        
        // Verificar permisos
        if (req.session.userRole !== 'validador' && req.session.userRole !== 'admin') {
            return res.status(403).json({
                success: false,
                error: 'No tienes permiso'
            });
        }
        
        // Obtener la publicación con sus imágenes y usuario
        const publicacion = await Publicacion.findByPk(publicacionId, {
            include: [
                { model: Imagen, as: 'Imagens' },
                { model: Usuario, as: 'Usuario' }
            ]
        });
        
        if (!publicacion) {
            return res.status(404).json({
                success: false,
                error: 'Publicación no encontrada'
            });
        }
        
        // Desactivar la publicación
        await publicacion.update({
            activa: false,
            desactivada_por_denuncias: true
        });
        
        // Incrementar contador de publicaciones bajadas del usuario
        await publicacion.Usuario.increment('publicaciones_bajadas');
        
        // Verificar si el usuario llegó a 3 publicaciones bajadas
        const usuarioActualizado = await Usuario.findByPk(publicacion.usuario_id);
        
        if (usuarioActualizado.publicaciones_bajadas >= 3) {
            await usuarioActualizado.update({ activo: false });
            console.log(`🚫 Usuario ${usuarioActualizado.nombre} ha sido desactivado por tener 3 publicaciones bajadas`);
        }
        
        // Cambiar estado de todas las denuncias relacionadas a "aprobada"
        const imagenesIds = publicacion.Imagens.map(img => img.id);
        if (imagenesIds.length > 0) {
            await DenunciaImagen.update(
                { estado: 'aprobada' },
                { where: { imagen_id: imagenesIds } }
            );
        }
        
        res.json({
            success: true,
            message: 'Publicación desactivada correctamente'
        });
        
    } catch (error) {
        console.error('Error al aprobar denuncia:', error);
        res.status(500).json({
            success: false,
            error: 'Error al procesar la denuncia'
        });
    }
};

// Rechazar denuncias (desestimar)
const rejectReports = async (req, res) => {
    try {
        const publicacionId = req.params.publicacionId;
        
        // Verificar permisos
        if (req.session.userRole !== 'validador' && req.session.userRole !== 'admin') {
            return res.status(403).json({
                success: false,
                error: 'No tienes permiso'
            });
        }
        
        // Obtener imágenes de la publicación
        const publicacion = await Publicacion.findByPk(publicacionId, {
            include: [{ model: Imagen, as: 'Imagens' }]
        });
        
        if (!publicacion) {
            return res.status(404).json({
                success: false,
                error: 'Publicación no encontrada'
            });
        }
        
        // Cambiar estado de todas las denuncias relacionadas a "rechazada"
        const imagenesIds = publicacion.Imagens.map(img => img.id);
        if (imagenesIds.length > 0) {
            await DenunciaImagen.update(
                { estado: 'rechazada' },
                { where: { imagen_id: imagenesIds } }
            );
        }
        
        res.json({
            success: true,
            message: 'Denuncias desestimadas correctamente'
        });
        
    } catch (error) {
        console.error('Error al rechazar denuncias:', error);
        res.status(500).json({
            success: false,
            error: 'Error al procesar la solicitud'
        });
    }
};

module.exports = {
    reportImage,
    getPendingReports,
    approveReport,
    rejectReports
};