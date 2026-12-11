const { Op } = require('sequelize');
const { Publicacion, Imagen, Etiqueta, Usuario, Comentario, Valoracion, DenunciaImagen, DenunciaComentario, Denuncia, Interesado, PublicacionEtiqueta, Coleccion, ColeccionPublicacion } = require('../models');
const { sequelize } = require('../models');
const sharp = require('sharp');
const { uploadFile, deleteFile } = require('../services/supabaseStorage');
const { getPagination, buildPaginationMeta, buildPageUrl } = require('../utils/pagination');

const escapeXml = (unsafe = '') =>
    String(unsafe)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');

const hasActiveReport = async (postId) => {
    const count = await DenunciaImagen.count({
        where: {
            estado: { [Op.in]: ['pendiente', 'aprobada'] }
        },
        include: [{
            model: Imagen,
            as: 'Imagen',
            attributes: [],
            where: { publicacion_id: postId },
            required: true
        }]
    });
    return count > 0;
};

const deleteImagesDependencies = async (imagenIds, transaction) => {
    if (!imagenIds || imagenIds.length === 0) return;

    const comentarios = await Comentario.findAll({
        where: { imagen_id: imagenIds },
        attributes: ['id'],
        transaction
    });
    const comentarioIds = comentarios.map(c => c.id);

    if (comentarioIds.length > 0) {
        await DenunciaComentario.destroy({
            where: { comentario_id: comentarioIds },
            transaction
        });
    }

    await Comentario.destroy({ where: { imagen_id: imagenIds }, transaction });
    await Valoracion.destroy({ where: { imagen_id: imagenIds }, transaction });
    await DenunciaImagen.destroy({ where: { imagen_id: imagenIds }, transaction });
    await Denuncia.destroy({ where: { imagen_id: imagenIds }, transaction });
    await Interesado.destroy({ where: { imagen_id: imagenIds }, transaction });
    await sequelize.query(
        'DELETE FROM intereses WHERE imagen_id = ANY($1::int[])',
        { bind: [imagenIds], transaction }
    ).catch(() => {});
};

const getStoragePathFromUrl = (url) => {
    if (!url || !url.includes('/storage/v1/object/public/')) return null;
    const parts = url.split('/storage/v1/object/public/');
    if (parts.length < 2) return null;
    const slashIndex = parts[1].indexOf('/');
    if (slashIndex === -1) return null;
    return parts[1].substring(slashIndex + 1);
};

// Mostrar formulario de creación
const showCreateForm = (req, res) => {
    res.render('posts/create', {
        title: 'Crear Publicación',
        user: req.session.userId ? {
            id: req.session.userId,
            nombre: req.session.userNombre,
            rol: req.session.userRole
        } : null,
        error: req.query.error,
        success: req.query.success
    });
};

// Función auxiliar para aplicar marca de agua desde buffer
const applyWatermarkToBuffer = async (imageBuffer, watermarkText, width, height) => {
    const fontSize = Math.max(20, Math.min(60, Math.floor(width * 0.05)));
    const safeText = escapeXml(watermarkText.trim());

    const svgWatermark = `
        <svg width="${width}" height="${height}">
            <defs>
                <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
                    <feDropShadow dx="2" dy="2" stdDeviation="3" flood-opacity="0.5"/>
                </filter>
            </defs>
            <text x="50%" y="50%"
                  font-size="${fontSize}"
                  fill="rgba(255,255,255,0.6)"
                  text-anchor="middle"
                  dominant-baseline="middle"
                  font-family="Arial, sans-serif"
                  font-weight="bold"
                  filter="url(#shadow)"
                  transform="rotate(-25, ${width/2}, ${height/2})">
                ${safeText}
            </text>
        </svg>
    `;

    return sharp(imageBuffer)
        .composite([{ input: Buffer.from(svgWatermark), top: 0, left: 0 }])
        .jpeg({ quality: 85 })
        .toBuffer();
};

const processAndUploadImage = async (file, userId, licencia, marcaAguaTexto) => {
    // Obtener dimensiones reales DESPUÉS del resize para evitar que el SVG exceda al buffer
    const { data: optimizedBuffer, info } = await sharp(file.buffer)
        .rotate()
        .resize(1920, 1080, {
            fit: 'inside',
            withoutEnlargement: true
        })
        .jpeg({ quality: 85 })
        .toBuffer({ resolveWithObject: true });

    let finalBuffer = optimizedBuffer;
    let watermarkText = null;

    if (licencia === 'copyright' && marcaAguaTexto && marcaAguaTexto.trim()) {
        finalBuffer = await applyWatermarkToBuffer(
            optimizedBuffer,
            marcaAguaTexto,
            info.width,
            info.height
        );
        watermarkText = marcaAguaTexto.trim();
    }

    const result = await uploadFile({
        buffer: finalBuffer,
        mimetype: 'image/jpeg',
        userId,
        folder: 'posts'
    });

    return { url: result.url, watermarkText };
};



const parseTags = (etiquetas = '') => [
    ...new Set(
        String(etiquetas)
            .split(',')
            .map(e => e.trim().toLowerCase())
            .filter(Boolean)
    )
];

const syncPostTags = async (publicacion, etiquetasArray, { replace = false } = {}) => {
    if (replace) {
        await publicacion.setEtiqueta([]);
    }
    for (const nombre of etiquetasArray) {
        let etiqueta = await Etiqueta.findOne({ where: { nombre } });
        if (!etiqueta) {
            etiqueta = await Etiqueta.create({ nombre });
        }
        await publicacion.addEtiqueta(etiqueta);
    }
};

// Crear nueva publicación — VERSIÓN SUPABASE
const createPost = async (req, res) => {
    try {
        const { titulo, descripcion, etiquetas, licencia, marca_agua_texto } = req.body;
        const files = req.files;

        // Validaciones
        if (!titulo || !files || files.length === 0) {
            return res.redirect('/posts/create?error=Título y al menos una imagen son obligatorios');
        }

        const etiquetasArray = parseTags(etiquetas);
        if (etiquetasArray.length === 0) {
            return res.redirect('/posts/create?error=Debes agregar al menos una etiqueta válida');
        }

        if (files.length > 10) {
            return res.redirect('/posts/create?error=Máximo 10 imágenes por publicación');
        }

        // Crear publicación
        const publicacion = await Publicacion.create({
            titulo,
            descripcion: descripcion || null,
            usuario_id: req.session.userId,
            comentarios_abiertos: true,
            activa: true
        });

        // Procesar cada imagen
        const imagenesProcesadas = [];
        const erroresImagenes = [];

        for (let i = 0; i < files.length; i++) {
            const file = files[i];

            try {
                const { url, watermarkText } = await processAndUploadImage(
                    file,
                    req.session.userId,
                    licencia,
                    marca_agua_texto
                );

                // Guardar en BD con URL de Supabase
                await Imagen.create({
                    publicacion_id: publicacion.id,
                    url,
                    licencia: licencia,
                    marca_agua_texto: watermarkText,
                    orden: i
                });

                imagenesProcesadas.push(file.originalname);

            } catch (imgError) {
                console.error(`Error procesando imagen ${file.originalname}:`, imgError);
                erroresImagenes.push(file.originalname);

                // Subir la imagen original sin procesar como fallback
                try {
                    const result = await uploadFile({
                        buffer: file.buffer,
                        mimetype: file.mimetype,
                        userId: req.session.userId,
                        folder: 'posts'
                    });
                    await Imagen.create({
                        publicacion_id: publicacion.id,
                        url: result.url,
                        licencia: licencia,
                        marca_agua_texto: null,
                        orden: i
                    });
                } catch (fallbackError) {
                    console.error(`Error en fallback para ${file.originalname}:`, fallbackError);
                }
            }
        }

        // Procesar etiquetas
        await syncPostTags(publicacion, etiquetasArray);

        if (erroresImagenes.length > 0) {
            return res.redirect(`/posts/${publicacion.id}?warning=Algunas imágenes no se procesaron correctamente: ${erroresImagenes.join(', ')}`);
        }

        res.redirect(`/posts/${publicacion.id}?success=Publicación creada exitosamente`);

    } catch (error) {
        console.error('Error al crear publicación:', error);
        let errorMsg = 'Error al crear la publicación';
        if (error.message.includes('sharp')) {
            errorMsg = 'Error al procesar las imágenes. Intenta con imágenes más pequeñas.';
        } else if (error.name === 'SequelizeValidationError') {
            errorMsg = 'Error de validación. Verifica los datos ingresados.';
        }
        res.redirect(`/posts/create?error=${encodeURIComponent(errorMsg)}`);
    }
};

// Ver publicación
const viewPost = async (req, res) => {
    try {
        const id = req.params.id;
        const postId = parseInt(id);
        if (isNaN(postId) || postId <= 0 || String(postId) !== id) {
            return res.status(404).render('404', {
                title: 'No encontrado',
                user: req.session.userId ? {
                    id: req.session.userId,
                    nombre: req.session.userNombre
                } : null
            });
        }

        const post = await Publicacion.findByPk(postId, {
            include: [
                { model: Imagen, as: 'Imagens' },
                { model: Etiqueta, as: 'Etiqueta' },
                { model: Usuario, as: 'Usuario' }
            ]
        });

        const esModerador = req.session.userRole === 'validador' || req.session.userRole === 'admin';
        if (!post || (!post.activa && !esModerador)) {
            return res.status(404).render('404', {
                title: 'No encontrado',
                user: req.session.userId ? {
                    id: req.session.userId,
                    nombre: req.session.userNombre
                } : null
            });
        }

        const tieneDenuncias = await hasActiveReport(postId);

        let userCollections = [];
        let savedCollections = [];
        let isFavorite = false;
        if (req.session.userId) {
            userCollections = await Coleccion.findAll({
                where: { usuario_id: req.session.userId },
                order: [['nombre', 'ASC']]
            });
            const colIds = userCollections.map(c => c.id);
            if (colIds.length > 0) {
                const savedRows = await ColeccionPublicacion.findAll({
                    where: {
                        coleccion_id: { [Op.in]: colIds },
                        publicacion_id: postId
                    },
                    attributes: ['coleccion_id']
                });
                const savedIdSet = new Set(savedRows.map(r => r.coleccion_id));
                savedCollections = userCollections
                    .filter(c => savedIdSet.has(c.id))
                    .map(c => c.toJSON());
                isFavorite = savedCollections.some(c => c.nombre.toLowerCase() === 'favoritos');
            }
        }

        res.render('posts/view', {
            title: post.titulo,
            post: post.toJSON(),
            tieneDenuncias,
            userCollections: userCollections.map(c => c.toJSON()),
            savedCollections,
            isFavorite,
            success: req.query.success,
            warning: req.query.warning,
            user: req.session.userId ? {
                id: req.session.userId,
                nombre: req.session.userNombre,
                rol: req.session.userRole
            } : null
        });
    } catch (error) {
        console.error('Error en viewPost:', error);
        res.status(500).send('Error al cargar la publicación');
    }
};

// Listar publicaciones del usuario (paginado de a 8)
const myPosts = async (req, res) => {
    try {
        const { page, limit } = getPagination(req.query.page, 8);
        const totalItems = await Publicacion.count({
            where: { usuario_id: req.session.userId }
        });
        const paginacion = buildPaginationMeta(totalItems, page, limit);
        const effectiveOffset = (paginacion.currentPage - 1) * limit;

        const posts = await Publicacion.findAll({
            where: { usuario_id: req.session.userId },
            include: [
                { model: Imagen, as: 'Imagens', separate: true, limit: 1, order: [['orden', 'ASC']] },
                { model: Etiqueta, as: 'Etiqueta', required: false }
            ],
            order: [['created_at', 'DESC']],
            limit,
            offset: effectiveOffset
        });

        res.render('posts/my-posts', {
            title: 'Mis Publicaciones',
            posts: posts.map(p => p.toJSON()),
            paginacion,
            paginacionBaseUrl: '/my-posts',
            paginacionQuery: {},
            buildPageUrl,
            user: {
                id: req.session.userId,
                nombre: req.session.userNombre,
                rol: req.session.userRole
            }
        });
    } catch (error) {
        console.error('Error en myPosts:', error);
        res.status(500).send('Error al cargar tus publicaciones');
    }
};

// Mostrar formulario de edición
const showEditForm = async (req, res) => {
    try {
        const id = req.params.id;
        const postId = parseInt(id);
        if (isNaN(postId) || postId <= 0) {
            return res.status(404).render('404', {
                title: 'No encontrado',
                user: req.session.userId ? {
                    id: req.session.userId,
                    nombre: req.session.userNombre
                } : null
            });
        }

        const post = await Publicacion.findByPk(postId, {
            include: [
                { model: Imagen, as: 'Imagens' },
                { model: Etiqueta, as: 'Etiqueta' }
            ]
        });

        const esModerador = req.session.userRole === 'validador' || req.session.userRole === 'admin';
        if (!post || (!post.activa && !esModerador)) {
            return res.status(404).render('404', {
                title: 'No encontrado',
                user: req.session.userId ? {
                    id: req.session.userId,
                    nombre: req.session.userNombre
                } : null
            });
        }

        if (post.usuario_id !== req.session.userId) {
            return res.status(403).send('No tienes permiso para editar esta publicación');
        }

        if (await hasActiveReport(postId)) {
            return res.redirect(`/posts/${postId}?warning=${encodeURIComponent('Esta publicación recibió una denuncia y no puede modificarse.')}`);
        }

        const etiquetasString = post.Etiqueta ? post.Etiqueta.map(e => e.nombre).join(', ') : '';

        res.render('posts/edit', {
            title: 'Editar Publicación',
            post: post.toJSON(),
            etiquetasString: etiquetasString,
            user: {
                id: req.session.userId,
                nombre: req.session.userNombre,
                rol: req.session.userRole
            },
            error: req.query.error,
            success: req.query.success
        });
    } catch (error) {
        console.error('Error en showEditForm:', error);
        res.redirect('/my-posts?error=Error al cargar el formulario de edición');
    }
};

// Actualizar publicación
const updatePost = async (req, res) => {
    try {
        const id = req.params.id;
        const postId = parseInt(id);
        if (isNaN(postId) || postId <= 0) {
            return res.status(404).render('404', {
                title: 'No encontrado',
                user: req.session.userId ? {
                    id: req.session.userId,
                    nombre: req.session.userNombre
                } : null
            });
        }

        const { titulo, descripcion, etiquetas, comentarios_abiertos } = req.body;
        const post = await Publicacion.findByPk(postId);

        if (!post) return res.status(404).send('Publicación no encontrada');
        if (post.usuario_id !== req.session.userId) return res.status(403).send('No tienes permiso');

        if (await hasActiveReport(postId)) {
            return res.redirect(`/posts/${postId}?warning=${encodeURIComponent('Esta publicación recibió una denuncia y no puede modificarse.')}`);
        }

        await post.update({
            titulo,
            descripcion: descripcion || null,
            comentarios_abiertos: comentarios_abiertos === 'on'
        });

        // Actualizar etiquetas
        const etiquetasArray = parseTags(etiquetas);
        if (etiquetasArray.length > 0) {
            await syncPostTags(post, etiquetasArray, { replace: true });
        }

        res.redirect(`/posts/${postId}?success=Publicación actualizada correctamente`);
    } catch (error) {
        console.error('Error en updatePost:', error);
        res.redirect(`/posts/${req.params.id}/edit?error=Error al actualizar la publicación`);
    }
};

// Eliminar publicación
const deletePost = async (req, res) => {
    const isAjax = req.method === 'DELETE' || req.headers['x-requested-with'] === 'XMLHttpRequest';
    try {
        const id = req.params.id;
        const postId = parseInt(id);
        if (isNaN(postId) || postId <= 0) {
            if (isAjax) return res.status(404).json({ error: 'Publicación no encontrada' });
            return res.status(404).render('404', {
                title: 'No encontrado',
                user: req.session.userId ? {
                    id: req.session.userId,
                    nombre: req.session.userNombre
                } : null
            });
        }

        const post = await Publicacion.findByPk(postId, {
            include: [{ model: Imagen, as: 'Imagens' }]
        });

        if (!post) return res.status(404).json({ error: 'Publicación no encontrada' });
        if (post.usuario_id !== req.session.userId && req.session.userRole !== 'admin') {
            return res.status(403).json({ error: 'No tienes permiso' });
        }

        const storagePaths = (post.Imagens || [])
            .map(imagen => getStoragePathFromUrl(imagen.url))
            .filter(Boolean);

        await sequelize.transaction(async (t) => {
            const imagenIds = (post.Imagens || []).map(imagen => imagen.id);
            await deleteImagesDependencies(imagenIds, t);
            if (imagenIds.length > 0) {
                await Imagen.destroy({ where: { id: imagenIds }, transaction: t });
            }
            await PublicacionEtiqueta.destroy({ where: { publicacion_id: post.id }, transaction: t });
            await ColeccionPublicacion.destroy({ where: { publicacion_id: post.id }, transaction: t });
            await post.destroy({ transaction: t });
        });

        // Eliminar imágenes de Supabase Storage luego de confirmar la transacción en BD
        for (const storagePath of storagePaths) {
            await deleteFile(storagePath).catch(err =>
                console.error('Error al eliminar de Supabase:', err)
            );
        }

        if (isAjax) {
            return res.json({ success: true, message: 'Publicación eliminada' });
        }
        res.redirect('/my-posts?success=Publicación eliminada correctamente');
    } catch (error) {
        console.error('Error en deletePost:', error);
        if (isAjax) {
            return res.status(500).json({ error: 'Error al eliminar la publicación' });
        }
        res.redirect('/my-posts?error=Error al eliminar la publicación');
    }
};

// Eliminar imagen individual
const deleteImage = async (req, res) => {
    try {
        const imagenId = req.params.imageId;
        const imagen = await Imagen.findByPk(imagenId, {
            include: [{ model: Publicacion }]
        });

        if (!imagen) return res.status(404).json({ error: 'Imagen no encontrada' });
        if (imagen.Publicacion.usuario_id !== req.session.userId && req.session.userRole !== 'admin') {
            return res.status(403).json({ error: 'No tienes permiso' });
        }

        if (await hasActiveReport(imagen.publicacion_id)) {
            return res.status(403).json({
                success: false,
                error: 'No puedes modificar una publicación que tiene denuncias registradas.'
            });
        }

        const totalImagenes = await Imagen.count({ where: { publicacion_id: imagen.publicacion_id } });
        if (totalImagenes <= 1) {
            return res.status(400).json({
                success: false,
                error: 'Una publicación debe tener al menos una imagen. Si deseas, elimina la publicación completa.'
            });
        }

        const storagePath = getStoragePathFromUrl(imagen.url);

        await sequelize.transaction(async (t) => {
            await deleteImagesDependencies([imagen.id], t);
            await imagen.destroy({ transaction: t });
        });

        // Eliminar de Supabase Storage
        if (storagePath) {
            await deleteFile(storagePath).catch(err =>
                console.error('Error al eliminar de Supabase:', err)
            );
        }

        res.json({ success: true, message: 'Imagen eliminada' });
    } catch (error) {
        console.error('Error en deleteImage:', error);
        res.status(500).json({ error: 'Error al eliminar la imagen' });
    }
};

// Agregar imágenes a publicación existente
const addImages = async (req, res) => {
    try {
        const postId = req.params.id;
        const files = req.files;
        const { licencia, marca_agua_texto } = req.body;

        const post = await Publicacion.findByPk(postId);
        if (!post) return res.status(404).json({ error: 'Publicación no encontrada' });
        if (post.usuario_id !== req.session.userId) return res.status(403).json({ error: 'No tienes permiso' });

        if (await hasActiveReport(postId)) {
            return res.redirect(`/posts/${postId}?warning=${encodeURIComponent('Esta publicación recibió una denuncia y no puede modificarse.')}`);
        }

        if (!files || files.length === 0) {
            return res.redirect(`/posts/${postId}/edit?error=Debes seleccionar al menos una imagen`);
        }

        const imagenesActuales = await Imagen.count({ where: { publicacion_id: postId } });
        if (imagenesActuales + files.length > 10) {
            return res.redirect(`/posts/${postId}/edit?error=${encodeURIComponent(`Máximo 10 imágenes por publicación (actualmente tienes ${imagenesActuales})`)}`);
        }

        for (let i = 0; i < files.length; i++) {
            const { url, watermarkText } = await processAndUploadImage(
                files[i],
                req.session.userId,
                licencia,
                marca_agua_texto
            );

            await Imagen.create({
                publicacion_id: postId,
                url,
                licencia: licencia,
                marca_agua_texto: watermarkText,
                orden: imagenesActuales + i
            });
        }

        res.redirect(`/posts/${postId}/edit?success=Imágenes agregadas correctamente`);
    } catch (error) {
        console.error('Error en addImages:', error);
        res.redirect(`/posts/${req.params.id}/edit?error=Error al agregar imágenes`);
    }
};

module.exports = {
    showCreateForm,
    createPost,
    viewPost,
    myPosts,
    showEditForm,
    updatePost,
    deletePost,
    deleteImage,
    addImages
};
