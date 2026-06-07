const { Valoracion, Imagen, Publicacion } = require('../models');
const { Notificacion } = require('../models');
const { sequelize } = require('../models');

// Obtener valoración de una imagen (promedio y si el usuario actual ya votó)
const getRating = async (req, res) => {
    try {
        const imagenId = req.params.imagenId;
        const usuarioId = req.session?.userId;
        
        const result = await Valoracion.findAll({
            where: { imagen_id: imagenId },
            attributes: [
                [sequelize.fn('AVG', sequelize.col('puntuacion')), 'promedio'],
                [sequelize.fn('COUNT', sequelize.col('id')), 'total']
            ]
        });
        
        const row = result.length > 0 ? result[0].dataValues : { promedio: null, total: '0' };
        let promedio = row.promedio;
        let total = parseInt(row.total);
        
        let userRating = null;
        if (usuarioId) {
            const userVote = await Valoracion.findOne({
                where: {
                    imagen_id: imagenId,
                    usuario_id: usuarioId
                }
            });
            if (userVote) {
                userRating = userVote.puntuacion;
            }
        }
        
        res.json({
            success: true,
            promedio: promedio ? parseFloat(promedio).toFixed(1) : 0,
            total: total || 0,
            userRating: userRating
        });
    } catch (error) {
        console.error('Error al obtener valoración:', error);
        res.status(500).json({ success: false, error: 'Error al cargar valoración' });
    }
};

// Valorar una imagen
const rateImage = async (req, res) => {
    try {
        const imagenId = req.params.imagenId;
        const usuarioId = req.session.userId;
        const { puntuacion } = req.body;
        
        // Validar puntuación
        const puntuacionNum = parseInt(puntuacion);
        if (isNaN(puntuacionNum) || puntuacionNum < 1 || puntuacionNum > 5) {
            return res.status(400).json({
                success: false,
                error: 'La puntuación debe ser entre 1 y 5'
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
        
        // No permitir que el autor valore su propia imagen
        if (imagen.Publicacion.usuario_id === usuarioId) {
            return res.status(403).json({
                success: false,
                error: 'No puedes valorar tu propia imagen'
            });
        }
        
        const [valoracion, created] = await Valoracion.findOrCreate({
            where: {
                imagen_id: imagenId,
                usuario_id: usuarioId
            },
            defaults: {
                puntuacion: puntuacionNum
            }
        });

        // Si ya existía, actualizar la puntuación
        if (!created) {
            await valoracion.update({ puntuacion: puntuacionNum });
        } else {
            // Si es nueva, crear notificación
            if (imagen.Publicacion.usuario_id !== usuarioId) {
                await Notificacion.create({
                    usuario_id: imagen.Publicacion.usuario_id,
                    tipo: 'valoracion',
                    usuario_origen_id: usuarioId,
                    referencia_id: imagen.id,
                    leida: false
                });
            }
        }

        res.json({
            success: true,
            message: created ? 'Valoración agregada' : 'Valoración actualizada',
            updated: !created
        });
    } catch (error) {
        console.error('Error al valorar imagen:', error);
        
        if (error.name === 'SequelizeUniqueConstraintError') {
            return res.status(400).json({
                success: false,
                error: 'Ya has valorado esta imagen'
            });
        }
        
        res.status(500).json({
            success: false,
            error: 'Error al valorar la imagen'
        });
    }
};

// Obtener imágenes mejor valoradas (para el home)
const getTopRatedImages = async (limit = 10) => {
    try {
        const result = await Valoracion.findAll({
            attributes: [
                'imagen_id',
                [sequelize.fn('AVG', sequelize.col('puntuacion')), 'promedio'],
                [sequelize.fn('COUNT', sequelize.col('id')), 'total_votos']
            ],
            include: [{
                model: Imagen,
                as: 'Imagen',
                include: [{
                    model: Publicacion,
                    as: 'Publicacion',
                    where: { activa: true }
                }]
            }],
            group: ['imagen_id', 'Imagen.id', 'Imagen.Publicacion.id'],
            having: sequelize.where(sequelize.fn('COUNT', sequelize.col('id')), '>=', 1),
            order: [[sequelize.fn('AVG', sequelize.col('puntuacion')), 'DESC']],
            limit: limit
        });
        
        return result;
    } catch (error) {
        console.error('Error al obtener top rated:', error);
        return [];
    }
};

module.exports = {
    getRating,
    rateImage,
    getTopRatedImages
};