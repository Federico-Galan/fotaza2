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

        if (!descripcion || descripcion.trim().length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Debes proporcionar una descripción para la denuncia'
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
            descripcion: descripcion.trim(),
            estado: 'pendiente'
        });
        
        // Contar cuántos usuarios DIFERENTES denunciaron la publicación (regla: más de 3)
        const [countRow] = await sequelize.query(`
            SELECT COUNT(DISTINCT d.usuario_id) AS total_usuarios
            FROM denuncias_imagenes d
            INNER JOIN imagenes img ON d.imagen_id = img.id
            WHERE img.publicacion_id = $1 AND d.estado = 'pendiente'
        `, {
            bind: [imagen.publicacion_id],
            type: sequelize.QueryTypes.SELECT
        });
        const cantidadDenuncias = parseInt(countRow?.total_usuarios || 0, 10);
              
        // Si supera las 3 denuncias de diferentes usuarios (> 3), notificar a validadores y administradores
        if (cantidadDenuncias === 4) {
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
            message: 'Imagen denunciada correctamente. Será revisada si acumula más de 3 denuncias.',
            cantidadDenuncias: cantidadDenuncias,
            requiereRevision: cantidadDenuncias > 3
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
        
        // Agrupar por publicación y filtrar las que tengan MÁS DE 3 denuncias de diferentes usuarios
        const publicacionesConDenuncias = {};
        denuncias.forEach(denuncia => {
            if (denuncia.Imagen && denuncia.Imagen.Publicacion && denuncia.Imagen.Publicacion.activa) {
                const publicacionId = denuncia.Imagen.Publicacion.id;
                if (!publicacionesConDenuncias[publicacionId]) {
                    publicacionesConDenuncias[publicacionId] = {
                        publicacion: denuncia.Imagen.Publicacion,
                        denuncias: [],
                        uniqueReporters: new Set()
                    };
                }
                publicacionesConDenuncias[publicacionId].denuncias.push(denuncia);
                publicacionesConDenuncias[publicacionId].uniqueReporters.add(denuncia.usuario_id);
            }
        });

        const publicacionesParaValidar = Object.values(publicacionesConDenuncias)
            .filter(item => item.uniqueReporters.size > 3)
            .map(item => ({
                publicacion: item.publicacion,
                denuncias: item.denuncias,
                uniqueReportersCount: item.uniqueReporters.size
            }));
        
        res.render('admin/reports', {
            title: 'Panel de Validación - Denuncias Pendientes',
            publicacionesConDenuncias: publicacionesParaValidar,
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
        let usuarioInactivado = false;
        
        if (usuarioActualizado.publicaciones_bajadas >= 3) {
            await usuarioActualizado.update({ activo: false });
            usuarioInactivado = true;
            // Cerrar sesiones activas del usuario inactivado en PostgreSQL
            await sequelize.query(
                `DELETE FROM session WHERE (sess->>'userId')::int = $1`,
                { bind: [usuarioActualizado.id] }
            ).catch(err => console.error('No se pudieron invalidar sesiones del usuario:', err.message));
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
            usuarioInactivado,
            message: usuarioInactivado
                ? 'Publicación desactivada. El usuario alcanzó 3 publicaciones bajadas y su cuenta fue inactivada.'
                : 'Publicación desactivada correctamente'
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