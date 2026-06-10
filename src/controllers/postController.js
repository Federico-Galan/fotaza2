const { Publicacion, Imagen, Etiqueta, Usuario } = require('../models');
const { sequelize } = require('../models');
const sharp = require('sharp');
const { uploadFile, deleteFile } = require('../services/supabaseStorage');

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
                ${watermarkText}
            </text>
        </svg>
    `;

    return sharp(imageBuffer)
        .composite([{ input: Buffer.from(svgWatermark), top: 0, left: 0 }])
        .toBuffer();
};

// Extraer storage path de una URL de Supabase
const getStoragePathFromUrl = (url) => {
    if (!url || !url.includes('/storage/v1/object/public/')) return null;
    const parts = url.split('/storage/v1/object/public/');
    if (parts.length < 2) return null;
    // parts[1] = "bucketName/path/to/file"
    const slashIndex = parts[1].indexOf('/');
    if (slashIndex === -1) return null;
    return parts[1].substring(slashIndex + 1);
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

        if (!etiquetas || etiquetas.length === 0) {
            return res.redirect('/posts/create?error=Debes agregar al menos una etiqueta');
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
                // 1. Optimizar imagen desde buffer
                const metadata = await sharp(file.buffer).metadata();
                const optimizedBuffer = await sharp(file.buffer)
                    .resize(1920, 1080, {
                        fit: 'inside',
                        withoutEnlargement: true
                    })
                    .jpeg({ quality: 85 })
                    .toBuffer();

                let finalBuffer = optimizedBuffer;
                let watermarkText = null;

                // 2. Aplicar marca de agua si corresponde
                if (licencia === 'copyright' && marca_agua_texto && marca_agua_texto.trim()) {
                    finalBuffer = await applyWatermarkToBuffer(
                        optimizedBuffer,
                        marca_agua_texto,
                        metadata.width,
                        metadata.height
                    );
                    watermarkText = marca_agua_texto;
                }

                // 3. Subir a Supabase Storage
                const result = await uploadFile({
                    buffer: finalBuffer,
                    mimetype: 'image/jpeg',
                    userId: req.session.userId,
                    folder: 'posts'
                });

                // 4. Guardar en BD con URL de Supabase
                await Imagen.create({
                    publicacion_id: publicacion.id,
                    url: result.url,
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
        const etiquetasArray = etiquetas.split(',').map(e => e.trim().toLowerCase());
        for (const nombre of etiquetasArray) {
            let etiqueta = await Etiqueta.findOne({ where: { nombre } });
            if (!etiqueta) {
                etiqueta = await Etiqueta.create({ nombre });
            }
            await publicacion.addEtiqueta(etiqueta);
        }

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

        if (!post) {
            return res.status(404).render('404', {
                title: 'No encontrado',
                user: req.session.userId ? {
                    id: req.session.userId,
                    nombre: req.session.userNombre
                } : null
            });
        }

        res.render('posts/view', {
            title: post.titulo,
            post: post.toJSON(),
            success: req.query.success,
            warning: req.query.warning,
            user: req.session.userId ? {
                id: req.session.userId,
                nombre: req.session.userNombre
            } : null
        });
    } catch (error) {
        console.error('Error en viewPost:', error);
        res.status(500).send('Error al cargar la publicación');
    }
};

// Listar publicaciones del usuario
const myPosts = async (req, res) => {
    try {
        const posts = await Publicacion.findAll({
            where: { usuario_id: req.session.userId },
            include: [
                { model: Imagen, as: 'Imagens', limit: 1, required: false },
                { model: Etiqueta, as: 'Etiqueta', required: false }
            ],
            order: [['created_at', 'DESC']]
        });

        res.render('posts/my-posts', {
            title: 'Mis Publicaciones',
            posts: posts.map(p => p.toJSON()),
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

        if (!post) {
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

        await post.update({
            titulo,
            descripcion: descripcion || null,
            comentarios_abiertos: comentarios_abiertos === 'on'
        });

        // Actualizar etiquetas
        if (etiquetas && etiquetas.trim()) {
            await post.setEtiqueta([]);
            const etiquetasArray = etiquetas.split(',').map(e => e.trim().toLowerCase());
            for (const nombre of etiquetasArray) {
                let etiqueta = await Etiqueta.findOne({ where: { nombre } });
                if (!etiqueta) etiqueta = await Etiqueta.create({ nombre });
                await post.addEtiqueta(etiqueta);
            }
        }

        res.redirect(`/posts/${postId}?success=Publicación actualizada correctamente`);
    } catch (error) {
        console.error('Error en updatePost:', error);
        res.redirect(`/posts/${req.params.id}/edit?error=Error al actualizar la publicación`);
    }
};

// Eliminar publicación
const deletePost = async (req, res) => {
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
            include: [{ model: Imagen, as: 'Imagens' }]
        });

        if (!post) return res.status(404).json({ error: 'Publicación no encontrada' });
        if (post.usuario_id !== req.session.userId && req.session.userRole !== 'admin') {
            return res.status(403).json({ error: 'No tienes permiso' });
        }

        // Eliminar imágenes de Supabase Storage
        if (post.Imagens && post.Imagens.length > 0) {
            for (const imagen of post.Imagens) {
                const storagePath = getStoragePathFromUrl(imagen.url);
                if (storagePath) {
                    await deleteFile(storagePath).catch(err =>
                        console.error('Error al eliminar de Supabase:', err)
                    );
                }
            }
        }

        await post.destroy();

        if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
            return res.json({ success: true, message: 'Publicación eliminada' });
        }
        res.redirect('/my-posts?success=Publicación eliminada correctamente');
    } catch (error) {
        console.error('Error en deletePost:', error);
        if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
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

        // Eliminar de Supabase Storage
        const storagePath = getStoragePathFromUrl(imagen.url);
        if (storagePath) {
            await deleteFile(storagePath).catch(err =>
                console.error('Error al eliminar de Supabase:', err)
            );
        }

        await imagen.destroy();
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

        const imagenesActuales = await Imagen.count({ where: { publicacion_id: postId } });

        for (let i = 0; i < files.length; i++) {
            const file = files[i];

            const metadata = await sharp(file.buffer).metadata();
            const optimizedBuffer = await sharp(file.buffer)
                .resize(1920, 1080, { fit: 'inside', withoutEnlargement: true })
                .jpeg({ quality: 85 })
                .toBuffer();

            let finalBuffer = optimizedBuffer;
            let watermarkText = null;

            if (licencia === 'copyright' && marca_agua_texto && marca_agua_texto.trim()) {
                finalBuffer = await applyWatermarkToBuffer(
                    optimizedBuffer, marca_agua_texto, metadata.width, metadata.height
                );
                watermarkText = marca_agua_texto;
            }

            const result = await uploadFile({
                buffer: finalBuffer,
                mimetype: 'image/jpeg',
                userId: req.session.userId,
                folder: 'posts'
            });

            await Imagen.create({
                publicacion_id: postId,
                url: result.url,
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
