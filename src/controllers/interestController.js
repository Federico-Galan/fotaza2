const { Interesado, Imagen, Publicacion, Usuario, Notificacion } = require('../models');
const { sequelize } = require('../models');
const path = require('path');
const fs = require('fs');
const { uploadFile } = require('../services/supabaseStorage');

// Expresar interés en una imagen
const expressInterest = async (req, res) => {
    try {
        const imagenId = req.params.imagenId;
        const usuarioId = req.session.userId;
        const { mensaje } = req.body;
        
        // Verificar que la imagen existe y tiene copyright
        const imagen = await Imagen.findByPk(imagenId, {
            include: [{ model: Publicacion, as: 'Publicacion' }]
        });
        
        if (!imagen) {
            return res.status(404).json({
                success: false,
                error: 'La imagen no existe'
            });
        }
        
        // Solo se puede interesar en imágenes con copyright
        if (imagen.licencia !== 'copyright') {
            return res.status(400).json({
                success: false,
                error: 'Solo se puede expresar interés en imágenes con copyright'
            });
        }
        
        // No puede interesar en su propia imagen
        if (imagen.Publicacion.usuario_id === usuarioId) {
            return res.status(400).json({
                success: false,
                error: 'No puedes expresar interés en tu propia imagen'
            });
        }
        
        // Verificar si ya expresó interés
        const existingInterest = await Interesado.findOne({
            where: {
                imagen_id: imagenId,
                usuario_interesado_id: usuarioId
            }
        });
        
        if (existingInterest) {
            return res.status(400).json({
                success: false,
                error: 'Ya has expresado interés en esta imagen'
            });
        }
        
        // Crear el interés
        const interest = await Interesado.create({
            imagen_id: imagenId,
            usuario_interesado_id: usuarioId,
            mensaje: mensaje || null,
            leido: false
        });
        
        // Crear notificación para el autor
        await Notificacion.create({
            usuario_id: imagen.Publicacion.usuario_id,
            tipo: 'me_interesa',
            usuario_origen_id: usuarioId,
            referencia_id: imagenId,
            leida: false
        });
        
        res.json({
            success: true,
            message: 'Has expresado interés en esta imagen. El autor será notificado.'
        });
        
    } catch (error) {
        console.error('Error en expressInterest:', error);
        
        if (error.name === 'SequelizeUniqueConstraintError') {
            return res.status(400).json({
                success: false,
                error: 'Ya has expresado interés en esta imagen'
            });
        }
        
        res.status(500).json({
            success: false,
            error: 'Error al expresar interés'
        });
    }
};

// Obtener solicitudes de interés para el autor
const getMyInterests = async (req, res) => {
    try {
        const usuarioId = req.session.userId;
        
        // Consulta usando SQL directo para evitar problemas de alias
        const intereses = await sequelize.query(`
            SELECT 
                i.id as interes_id,
                i.imagen_id,
                i.usuario_interesado_id,
                i.mensaje,
                i.leido,
                i.version_sin_marca_disponible,
                i.url_sin_marca,
                i.created_at,
                img.id as imagen_id_inner,
                img.url as imagen_url,
                img.licencia,
                p.id as publicacion_id,
                p.titulo as publicacion_titulo,
                u.id as autor_id,
                u.nombre as autor_nombre,
                u.email as autor_email,
                iu.id as interesado_id,
                iu.nombre as interesado_nombre,
                iu.email as interesado_email
            FROM interesados i
            INNER JOIN imagenes img ON i.imagen_id = img.id
            INNER JOIN publicaciones p ON img.publicacion_id = p.id
            INNER JOIN usuarios u ON p.usuario_id = u.id
            INNER JOIN usuarios iu ON i.usuario_interesado_id = iu.id
            WHERE p.usuario_id = $1
            ORDER BY i.created_at DESC
        `, {
            bind: [usuarioId],
            type: sequelize.QueryTypes.SELECT
        });
        
        // Si no hay resultados, mostrar array vacío
        if (!intereses || intereses.length === 0) {
            return res.render('interests/my-interests', {
                title: 'Solicitudes de Interés',
                intereses: [],
                noLeidosCount: 0,
                user: {
                    id: req.session.userId,
                    nombre: req.session.userNombre,
                    rol: req.session.userRole
                }
            });
        }
        
        // Transformar los resultados al formato esperado por la vista
        const interesesFormateados = intereses.map(interes => ({
            id: interes.interes_id,
            imagen_id: interes.imagen_id,
            usuario_interesado_id: interes.usuario_interesado_id,
            mensaje: interes.mensaje,
            leido: interes.leido,
            version_sin_marca_disponible: interes.version_sin_marca_disponible,
            url_sin_marca: interes.url_sin_marca,
            created_at: interes.created_at,
            Imagen: {
                id: interes.imagen_id_inner,
                url: interes.imagen_url,
                licencia: interes.licencia,
                Publicacion: {
                    id: interes.publicacion_id,
                    titulo: interes.publicacion_titulo,
                    usuario_id: interes.autor_id
                }
            },
            usuario_interesado: {
                id: interes.interesado_id,
                nombre: interes.interesado_nombre,
                email: interes.interesado_email
            }
        }));
        
        // Contar no leídos
        const noLeidosCount = interesesFormateados.filter(i => !i.leido).length;
        
        res.render('interests/my-interests', {
            title: 'Solicitudes de Interés',
            intereses: interesesFormateados,
            noLeidosCount: noLeidosCount,
            user: {
                id: req.session.userId,
                nombre: req.session.userNombre,
                rol: req.session.userRole
            }
        });
        
    } catch (error) {
        console.error('Error en getMyInterests:', error);
        // En caso de error, mostrar página vacía
        res.render('interests/my-interests', {
            title: 'Solicitudes de Interés',
            intereses: [],
            noLeidosCount: 0,
            user: {
                id: req.session.userId,
                nombre: req.session.userNombre,
                rol: req.session.userRole
            }
        });
    }
};

// Marcar interés como leído
const markAsRead = async (req, res) => {
    try {
        const interesId = req.params.id;
        const usuarioId = req.session.userId;
        
        // Verificar que el interés existe y pertenece al usuario
        const [interes] = await sequelize.query(`
            SELECT i.id, p.usuario_id
            FROM interesados i
            INNER JOIN imagenes img ON i.imagen_id = img.id
            INNER JOIN publicaciones p ON img.publicacion_id = p.id
            WHERE i.id = $1 AND p.usuario_id = $2
        `, {
            bind: [interesId, usuarioId],
            type: sequelize.QueryTypes.SELECT
        });
        
        if (!interes) {
            return res.status(404).json({
                success: false,
                error: 'Solicitud no encontrada'
            });
        }
        
        await sequelize.query(`
            UPDATE interesados SET leido = true WHERE id = $1
        `, {
            bind: [interesId]
        });
        
        res.json({
            success: true,
            message: 'Marcado como leído'
        });
        
    } catch (error) {
        console.error('Error en markAsRead:', error);
        res.status(500).json({
            success: false,
            error: 'Error al marcar como leído'
        });
    }
};

// Subir versión sin marca de agua
const uploadWatermarkFree = async (req, res) => {
    const isAjax = req.headers['x-requested-with'] === 'XMLHttpRequest';
    try {
        const interesId = req.params.id;
        const usuarioId = req.session.userId;
        
        // Verificar que el interés existe y el usuario es el autor
        const [interes] = await sequelize.query(`
            SELECT i.id, p.usuario_id
            FROM interesados i
            INNER JOIN imagenes img ON i.imagen_id = img.id
            INNER JOIN publicaciones p ON img.publicacion_id = p.id
            WHERE i.id = $1 AND p.usuario_id = $2
        `, {
            bind: [interesId, usuarioId],
            type: sequelize.QueryTypes.SELECT
        });
        
        if (!interes) {
            return res.status(404).json({
                success: false,
                error: 'Solicitud no encontrada'
            });
        }
        
        if (!req.file) {
            return res.status(400).json({
                success: false,
                error: 'Debes subir una imagen'
            });
        }
        
        // Subir versión sin marca a Supabase Storage
        const { url: urlSinMarca } = await uploadFile({
            buffer: req.file.buffer,
            mimetype: req.file.mimetype,
            userId: usuarioId,
            folder: 'watermark-free'
        });
        
        await sequelize.query(`
            UPDATE interesados 
            SET version_sin_marca_disponible = true, url_sin_marca = $1 
            WHERE id = $2
        `, {
            bind: [urlSinMarca, interesId]
        });
        
        if (isAjax) {
            return res.json({
                success: true,
                message: 'Versión sin marca de agua subida correctamente',
                url: urlSinMarca
            });
        }
        return res.redirect('/my-interests');
        
    } catch (error) {
        console.error('Error en uploadWatermarkFree:', error);
        if (isAjax) {
            return res.status(500).json({
                success: false,
                error: 'Error al subir la imagen'
            });
        }
        return res.status(500).send('Error al subir la imagen');
    }
};

// Descargar versión sin marca
const downloadWatermarkFree = async (req, res) => {
    try {
        const interesId = req.params.id;
        const usuarioId = req.session.userId;
        
        // Buscar el interés
        const [interes] = await sequelize.query(`
            SELECT 
                i.id,
                i.url_sin_marca,
                i.version_sin_marca_disponible,
                i.usuario_interesado_id,
                img.publicacion_id,
                p.usuario_id as autor_id
            FROM interesados i
            INNER JOIN imagenes img ON i.imagen_id = img.id
            INNER JOIN publicaciones p ON img.publicacion_id = p.id
            WHERE i.id = $1
        `, {
            bind: [interesId],
            type: sequelize.QueryTypes.SELECT
        });
        
        
        if (!interes) {
            return res.status(404).json({
                success: false,
                error: 'Solicitud no encontrada'
            });
        }
        
        // Verificar que el usuario es el interesado O el autor
        const esInteresado = (interes.usuario_interesado_id === usuarioId);
        const esAutor = (interes.autor_id === usuarioId);
        
        if (!esInteresado && !esAutor) {
            return res.status(403).json({
                success: false,
                error: 'No tienes permiso para descargar esta imagen'
            });
        }
        
        if (!interes.version_sin_marca_disponible || !interes.url_sin_marca) {
            return res.status(404).json({
                success: false,
                error: 'Versión sin marca no disponible aún'
            });
        }

        // Si está alojada en Supabase Storage (URL pública), descargar y enviar como adjunto
        if (interes.url_sin_marca.startsWith('http://') || interes.url_sin_marca.startsWith('https://')) {
            const fileResp = await fetch(interes.url_sin_marca);
            if (!fileResp.ok) {
                return res.status(404).json({
                    success: false,
                    error: 'Archivo no encontrado en el almacenamiento'
                });
            }
            const arrayBuffer = await fileResp.arrayBuffer();
            const filename = path.basename(new URL(interes.url_sin_marca).pathname);
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            res.setHeader('Content-Type', fileResp.headers.get('content-type') || 'application/octet-stream');
            return res.send(Buffer.from(arrayBuffer));
        }
        
        const filePath = path.join(__dirname, '../../public', interes.url_sin_marca);
            
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                error: 'Archivo no encontrado en el servidor'
            });
        }
        
        // Enviar el archivo para descargar
        res.download(filePath, path.basename(interes.url_sin_marca));
        
    } catch (error) {
        console.error('Error en downloadWatermarkFree:', error);
        res.status(500).json({
            success: false,
            error: 'Error al descargar: ' + error.message
        });
    }
};

// Obtener solicitudes de interés que HE ENVIADO
const getMySentInterests = async (req, res) => {
    try {
        const usuarioId = req.session.userId;
              
        // Obtener los intereses que este usuario ha enviado
        const intereses = await Interesado.findAll({
            where: { usuario_interesado_id: usuarioId },
            include: [
                {
                    model: Imagen,
                    as: 'Imagen',
                    include: [
                        {
                            model: Publicacion,
                            as: 'Publicacion',
                            include: [
                                {
                                    model: Usuario,
                                    as: 'Usuario',
                                    attributes: ['id', 'nombre', 'email']
                                }
                            ]
                        }
                    ]
                }
            ],
            order: [['created_at', 'DESC']]
        });

        // Formatear los datos para la vista
        const interesesFormateados = intereses.map(interes => ({
            id: interes.id,
            imagen_id: interes.imagen_id,
            mensaje: interes.mensaje,
            leido: interes.leido,
            version_sin_marca_disponible: interes.version_sin_marca_disponible,
            url_sin_marca: interes.url_sin_marca,
            created_at: interes.created_at,
            Imagen: interes.Imagen ? {
                id: interes.Imagen.id,
                url: interes.Imagen.url,
                licencia: interes.Imagen.licencia,
                Publicacion: interes.Imagen.Publicacion ? {
                    id: interes.Imagen.Publicacion.id,
                    titulo: interes.Imagen.Publicacion.titulo,
                    Usuario: interes.Imagen.Publicacion.Usuario ? {
                        id: interes.Imagen.Publicacion.Usuario.id,
                        nombre: interes.Imagen.Publicacion.Usuario.nombre,
                        email: interes.Imagen.Publicacion.Usuario.email
                    } : null
                } : null
            } : null
        }));
        
        res.render('interests/my-sent-interests', {
            title: 'Mis Solicitudes de Interés',
            intereses: interesesFormateados,
            user: {
                id: req.session.userId,
                nombre: req.session.userNombre,
                rol: req.session.userRole
            }
        });
        
    } catch (error) {
        console.error('Error en getMySentInterests:', error);
        res.render('interests/my-sent-interests', {
            title: 'Mis Solicitudes de Interés',
            intereses: [],
            user: {
                id: req.session.userId,
                nombre: req.session.userNombre,
                rol: req.session.userRole
            }
        });
    }
};

module.exports = {
    expressInterest,
    getMyInterests,
    markAsRead,
    uploadWatermarkFree,
    downloadWatermarkFree,
    getMySentInterests
};