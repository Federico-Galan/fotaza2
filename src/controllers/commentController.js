const { Comentario, Imagen, Publicacion, Usuario, Notificacion, DenunciaComentario } = require('../models');
const { sequelize } = require('../models');

// Obtener comentarios de una imagen
const getComments = async (req, res) => {
    try {
        const imagenId = req.params.imagenId;
        
        const comentarios = await Comentario.findAll({
            where: { 
                imagen_id: imagenId,
                activo: true
            },
            include: [
                { 
                    model: Usuario, 
                    as: 'Usuario',
                    attributes: ['id', 'nombre', 'avatar']
                }
            ],
            order: [['created_at', 'ASC']]
        });
        
        res.json({ success: true, comentarios });
    } catch (error) {
        console.error('Error al obtener comentarios:', error);
        res.status(500).json({ success: false, error: 'Error al cargar comentarios' });
    }
};

// Crear comentario
const createComment = async (req, res) => {
    try {
        const { contenido } = req.body;
        const imagenId = req.params.imagenId;
        const usuarioId = req.session.userId;
        
        if (!contenido || contenido.trim().length === 0) {
            return res.status(400).json({ 
                success: false, 
                error: 'El comentario no puede estar vacío' 
            });
        }
        
        if (contenido.length > 500) {
            return res.status(400).json({ 
                success: false, 
                error: 'El comentario no puede exceder 500 caracteres' 
            });
        }
        
        const imagen = await Imagen.findByPk(imagenId, {
            include: [{ 
                model: Publicacion, 
                as: 'Publicacion'
            }]
        });
        
        if (!imagen) {
            return res.status(404).json({ 
                success: false, 
                error: 'La imagen no existe' 
            });
        }
        
        if (!imagen.Publicacion.comentarios_abiertos) {
            return res.status(403).json({ 
                success: false, 
                error: 'Los comentarios están cerrados para esta publicación' 
            });
        }
        
        const comentario = await Comentario.create({
            imagen_id: imagenId,
            usuario_id: usuarioId,
            contenido: contenido.trim(),
            activo: true,
            denunciado: false
        });

        if (imagen.Publicacion.usuario_id !== usuarioId) {
             await Notificacion.create({
                usuario_id: imagen.Publicacion.usuario_id,
                tipo: 'comentario',
                usuario_origen_id: usuarioId,
                referencia_id: comentario.id
                });
        }
        
        const comentarioConUsuario = await Comentario.findByPk(comentario.id, {
            include: [
                { 
                    model: Usuario, 
                    as: 'Usuario',
                    attributes: ['id', 'nombre', 'avatar']
                }
            ]
        });
        
        res.json({ 
            success: true, 
            comentario: comentarioConUsuario,
            message: 'Comentario agregado'
        });
        
    } catch (error) {
        console.error('Error al crear comentario:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Error al publicar comentario' 
        });
    }
};

// Eliminar comentario
const deleteComment = async (req, res) => {
    try {
        const comentarioId = req.params.comentarioId;
        
        const comentario = await Comentario.findByPk(comentarioId, {
            include: [{ 
                model: Imagen, 
                as: 'Imagen',
                include: [{ model: Publicacion, as: 'Publicacion' }]
            }]
        });
        
        if (!comentario) {
            return res.status(404).json({ 
                success: false, 
                error: 'Comentario no encontrado' 
            });
        }
        
        const esAutor = comentario.usuario_id === req.session.userId;
        const esDueñoPublicacion = comentario.Imagen.Publicacion.usuario_id === req.session.userId;
        const esAdmin = req.session.userRole === 'admin';
        
        if (!esAutor && !esDueñoPublicacion && !esAdmin) {
            return res.status(403).json({ 
                success: false, 
                error: 'No tienes permiso para eliminar este comentario' 
            });
        }
        
        await sequelize.transaction(async (t) => {
            await DenunciaComentario.destroy({
                where: { comentario_id: comentario.id },
                transaction: t
            });
            await comentario.destroy({ transaction: t });
        });
        
        res.json({ 
            success: true, 
            message: 'Comentario eliminado' 
        });
        
    } catch (error) {
        console.error('Error al eliminar comentario:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Error al eliminar comentario' 
        });
    }
};

// Denunciar comentario 
const reportComment = async (req, res) => {
    try {
        const comentarioId = req.params.comentarioId;
        const { motivo } = req.body;
        const usuarioId = req.session.userId;
        
        if (!motivo || motivo.trim().length === 0) {
            return res.status(400).json({ 
                success: false, 
                error: 'Debes proporcionar un motivo para la denuncia' 
            });
        }
        
        const comentario = await Comentario.findByPk(comentarioId, {
            include: [{ 
                model: Imagen, 
                as: 'Imagen',
                include: [{ model: Publicacion, as: 'Publicacion' }]
            }]
        });
        
        if (!comentario) {
            return res.status(404).json({ 
                success: false, 
                error: 'Comentario no encontrado' 
            });
        }
        
        if (comentario.usuario_id === usuarioId) {
            return res.status(403).json({ 
                success: false, 
                error: 'No puedes denunciar tu propio comentario' 
            });
        }
        
        const denunciaExistente = await DenunciaComentario.findOne({
            where: {
                comentario_id: comentarioId,
                usuario_id: usuarioId
            }
        });
        
        if (denunciaExistente) {
            return res.status(400).json({ 
                success: false, 
                error: 'Ya has denunciado este comentario anteriormente' 
            });
        }
        
        await DenunciaComentario.create({
            comentario_id: comentarioId,
            usuario_id: usuarioId,
            motivo: motivo.trim()
        });
        
        await comentario.update({ denunciado: true });
        
        const cantidadDenuncias = await DenunciaComentario.count({
            where: { comentario_id: comentarioId }
        });
        
        if (cantidadDenuncias === 1 && comentario.Imagen.Publicacion.usuario_id !== usuarioId) {
            await Notificacion.create({
                usuario_id: comentario.Imagen.Publicacion.usuario_id,
                tipo: 'denuncia_comentario',
                usuario_origen_id: usuarioId,
                referencia_id: comentarioId
            });
        }
        
        res.json({ 
            success: true, 
            message: 'Comentario denunciado. Será revisado por el autor.' 
        });
        
    } catch (error) {
        console.error('Error al denunciar comentario:', error);
        
        if (error.name === 'SequelizeUniqueConstraintError') {
            return res.status(400).json({ 
                success: false, 
                error: 'Ya has denunciado este comentario anteriormente' 
            });
        }
        
        res.status(500).json({ 
            success: false, 
            error: 'Error al denunciar comentario' 
        });
    }
};

// Alternar estado de comentarios de una publicación
const toggleComments = async (req, res) => {
    try {
        const publicacionId = req.params.publicacionId;
        
        const publicacion = await Publicacion.findByPk(publicacionId);
        
        if (!publicacion) {
            return res.status(404).json({ 
                success: false, 
                error: 'Publicación no encontrada' 
            });
        }
        
        if (publicacion.usuario_id !== req.session.userId && req.session.userRole !== 'admin') {
            return res.status(403).json({ 
                success: false, 
                error: 'No tienes permiso' 
            });
        }
        
        await publicacion.update({ 
            comentarios_abiertos: !publicacion.comentarios_abiertos 
        });
        
        res.json({ 
            success: true, 
            comentarios_abiertos: publicacion.comentarios_abiertos,
            message: publicacion.comentarios_abiertos ? 'Comentarios abiertos' : 'Comentarios cerrados'
        });
        
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Error al cambiar estado de comentarios' 
        });
    }
};

// Listar comentarios denunciados en publicaciones del autor (organizados)
const getReportedCommentsForAuthor = async (req, res) => {
    try {
        const usuarioId = req.session.userId;

        const comentarios = await Comentario.findAll({
            where: {
                activo: true,
                denunciado: true
            },
            include: [
                {
                    model: Usuario,
                    as: 'Usuario',
                    attributes: ['id', 'nombre', 'avatar']
                },
                {
                    model: Imagen,
                    as: 'Imagen',
                    required: true,
                    include: [{
                        model: Publicacion,
                        as: 'Publicacion',
                        where: { usuario_id: usuarioId },
                        required: true,
                        attributes: ['id', 'titulo']
                    }]
                },
                {
                    model: DenunciaComentario,
                    include: [{
                        model: Usuario,
                        attributes: ['id', 'nombre']
                    }]
                }
            ],
            order: [['created_at', 'DESC']]
        });

        res.render('comments/reported', {
            title: 'Comentarios Denunciados',
            comentarios: comentarios.map(c => c.toJSON()),
            user: {
                id: req.session.userId,
                nombre: req.session.userNombre,
                rol: req.session.userRole
            }
        });
    } catch (error) {
        console.error('Error en getReportedCommentsForAuthor:', error);
        res.status(500).send('Error al cargar comentarios denunciados');
    }
};

// Desestimar denuncias de un comentario (solo dueño de publicación o admin)
const dismissCommentReports = async (req, res) => {
    try {
        const comentarioId = req.params.comentarioId;
        const comentario = await Comentario.findByPk(comentarioId, {
            include: [{
                model: Imagen,
                as: 'Imagen',
                include: [{ model: Publicacion, as: 'Publicacion' }]
            }]
        });

        if (!comentario) {
            return res.status(404).json({ success: false, error: 'Comentario no encontrado' });
        }

        const esDueñoPublicacion = comentario.Imagen.Publicacion.usuario_id === req.session.userId;
        const esAdmin = req.session.userRole === 'admin';
        if (!esDueñoPublicacion && !esAdmin) {
            return res.status(403).json({ success: false, error: 'No tienes permiso' });
        }

        await sequelize.transaction(async (t) => {
            await DenunciaComentario.destroy({
                where: { comentario_id: comentario.id },
                transaction: t
            });
            await comentario.update({ denunciado: false }, { transaction: t });
        });

        res.json({ success: true, message: 'Denuncias desestimadas correctamente' });
    } catch (error) {
        console.error('Error en dismissCommentReports:', error);
        res.status(500).json({ success: false, error: 'Error al desestimar denuncias' });
    }
};

module.exports = {
    getComments,
    createComment,
    deleteComment,
    reportComment,
    toggleComments,
    getReportedCommentsForAuthor,
    dismissCommentReports
};