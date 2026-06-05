const { Publicacion, Imagen, Etiqueta, Usuario } = require('../models');
const { sequelize } = require('../models');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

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

// Función auxiliar para aplicar marca de agua de forma segura
const applyWatermark = async (inputPath, outputPath, watermarkText) => {
    try {
        // Obtener dimensiones de la imagen original
        const metadata = await sharp(inputPath).metadata();
        
        // Calcular tamaño de texto proporcional (10% del ancho de la imagen)
        const fontSize = Math.max(20, Math.min(60, Math.floor(metadata.width * 0.05)));
        
        // Crear SVG para marca de agua
        const svgWatermark = `
            <svg width="${metadata.width}" height="${metadata.height}">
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
                      transform="rotate(-25, ${metadata.width/2}, ${metadata.height/2})">
                    ${watermarkText}
                </text>
            </svg>
        `;
        
        // Aplicar marca de agua
        await sharp(inputPath)
            .composite([{
                input: Buffer.from(svgWatermark),
                top: 0,
                left: 0
            }])
            .toFile(outputPath);
        
        return true;
    } catch (error) {
        console.error('Error al aplicar marca de agua:', error);
        // Si falla la marca de agua, copiar la imagen original
        await sharp(inputPath).toFile(outputPath);
        return false;
    }
};

// Crear nueva publicación - VERSIÓN CORREGIDA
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
            let finalPath = `/uploads/${file.filename}`;
            let watermarkText = null;
            
            try {
                // Optimizar imagen siempre (reducir tamaño)
                const optimizedPath = path.join(__dirname, '../../public/uploads', `opt_${file.filename}`);
                
                // Optimizar imagen (redimensionar si es muy grande)
                await sharp(file.path)
                    .resize(1920, 1080, { 
                        fit: 'inside', 
                        withoutEnlargement: true 
                    })
                    .jpeg({ quality: 85 })
                    .toFile(optimizedPath);
                
                // Si tiene copyright y texto de marca de agua
                if (licencia === 'copyright' && marca_agua_texto && marca_agua_texto.trim()) {
                    const watermarkedPath = path.join(__dirname, '../../public/uploads', `wm_${file.filename}`);
                    await applyWatermark(optimizedPath, watermarkedPath, marca_agua_texto);
                    
                    // Eliminar archivo optimizado temporal
                    fs.unlinkSync(optimizedPath);
                    finalPath = `/uploads/wm_${file.filename}`;
                    watermarkText = marca_agua_texto;
                } else {
                    // Usar imagen optimizada
                    finalPath = `/uploads/opt_${file.filename}`;
                    watermarkText = null;
                }
                
                // Eliminar archivo original
                if (fs.existsSync(file.path)) {
                    fs.unlinkSync(file.path);
                }
                
                // Guardar en BD
                await Imagen.create({
                    publicacion_id: publicacion.id,
                    url: finalPath,
                    licencia: licencia,
                    marca_agua_texto: watermarkText,
                    orden: i
                });
                
                imagenesProcesadas.push(file.filename);
                
            } catch (imgError) {
                console.error(`Error procesando imagen ${file.filename}:`, imgError);
                erroresImagenes.push(file.originalname);
                
                // Si falla el procesamiento, guardar la imagen original
                if (fs.existsSync(file.path)) {
                    const fallbackPath = `/uploads/${file.filename}`;
                    await Imagen.create({
                        publicacion_id: publicacion.id,
                        url: fallbackPath,
                        licencia: licencia,
                        marca_agua_texto: null,
                        orden: i
                    });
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
        
        // Mensaje según resultado
        if (erroresImagenes.length > 0) {
            return res.redirect(`/posts/${publicacion.id}?warning=Algunas imágenes no se procesaron correctamente: ${erroresImagenes.join(', ')}`);
        }
        
        res.redirect(`/posts/${publicacion.id}?success=Publicación creada exitosamente`);
        
    } catch (error) {
        console.error('Error al crear publicación:', error);
        
        // Mensaje de error amigable según el tipo de error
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
        
        // Validar que el ID sea un número válido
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
                { 
                    model: Imagen,
                    as: 'Imagens'
                },
                { 
                    model: Etiqueta,
                    as: 'Etiqueta'
                },
                { 
                    model: Usuario,
                    as: 'Usuario'
                }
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
        
        const postData = post.toJSON();
        
        res.render('posts/view', {
            title: post.titulo,
            post: postData,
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
                { 
                    model: Imagen,
                    as: 'Imagens',
                    limit: 1,
                    required: false
                },
                { 
                    model: Etiqueta,
                    as: 'Etiqueta',
                    required: false
                }
            ],
            order: [['created_at', 'DESC']]
        });
        
        const postsData = posts.map(post => post.toJSON());
        
        res.render('posts/my-posts', {
            title: 'Mis Publicaciones',
            posts: postsData,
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
        const post = await Publicacion.findByPk(req.params.id, {
            include: [
                { 
                    model: Imagen,
                    as: 'Imagens'
                },
                { 
                    model: Etiqueta,
                    as: 'Etiqueta'
                }
            ]
        });
        
        // Verificar que la publicación existe
        if (!post) {
            return res.status(404).render('404', { 
                title: 'No encontrado',
                user: req.session.userId ? {
                    id: req.session.userId,
                    nombre: req.session.userNombre
                } : null
            });
        }
        
        // Verificar que el usuario es el dueño
        if (post.usuario_id !== req.session.userId) {
            return res.status(403).send('No tienes permiso para editar esta publicación');
        }
        
        // Obtener etiquetas como string separado por comas
        const etiquetasString = post.Etiqueta ? post.Etiqueta.map(e => e.nombre).join(', ') : '';
        
        res.render('posts/edit', {
            title: 'Editar Publicación',
            post: post.toJSON(),
            etiquetasString: etiquetasString,
            user: {
                id: req.session.userId,
                nombre: req.session.userNombre,
                rol: req.session.userRoles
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
        
        // Buscar publicación
        const post = await Publicacion.findByPk(postId);
        
        if (!post) {
            return res.status(404).send('Publicación no encontrada');
        }
        
        // Verificar que el usuario es el dueño
        if (post.usuario_id !== req.session.userId) {
            return res.status(403).send('No tienes permiso para editar esta publicación');
        }
        
        
        // Actualizar datos básicos
        await post.update({
            titulo: titulo,
            descripcion: descripcion || null,
            comentarios_abiertos: comentarios_abiertos === 'on'
        });
        
        // Actualizar etiquetas
        if (etiquetas && etiquetas.trim()) {
            // Eliminar etiquetas actuales
            await post.setEtiqueta([]);
            
            // Agregar nuevas etiquetas
            const etiquetasArray = etiquetas.split(',').map(e => e.trim().toLowerCase());
            for (const nombre of etiquetasArray) {
                let etiqueta = await Etiqueta.findOne({ where: { nombre } });
                if (!etiqueta) {
                    etiqueta = await Etiqueta.create({ nombre });
                }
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
 
        
        // Buscar publicación con sus imágenes
        const post = await Publicacion.findByPk(postId, {
            include: [{ model: Imagen, as: 'Imagens' }]
        });
        
        if (!post) {
            return res.status(404).json({ error: 'Publicación no encontrada' });
        }
        
        // Verificar que el usuario es el dueño
        if (post.usuario_id !== req.session.userId && req.session.userRole !== 'admin') {
            return res.status(403).json({ error: 'No tienes permiso para eliminar esta publicación' });
        }
        
        // Eliminar archivos de imágenes del servidor
        if (post.Imagens && post.Imagens.length > 0) {
            for (const imagen of post.Imagens) {
                const imagePath = path.join(__dirname, '../../public', imagen.url);
                if (fs.existsSync(imagePath)) {
                    fs.unlinkSync(imagePath);
                }
            }
        }
        
        // Eliminar la publicación (las imágenes se eliminarán en cascada por la BD)
        await post.destroy();
        
        // Si es solicitud AJAX, devolver JSON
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

// Eliminar imagen individual de una publicación
const deleteImage = async (req, res) => {
    try {
        const imagenId = req.params.imageId;
        
        const imagen = await Imagen.findByPk(imagenId, {
            include: [{ model: Publicacion }]
        });
        
        if (!imagen) {
            return res.status(404).json({ error: 'Imagen no encontrada' });
        }
        
        // Verificar permisos
        if (imagen.Publicacion.usuario_id !== req.session.userId && req.session.userRole !== 'admin') {
            return res.status(403).json({ error: 'No tienes permiso' });
        }
        
        // Eliminar archivo físico
        const imagePath = path.join(__dirname, '../../public', imagen.url);
        if (fs.existsSync(imagePath)) {
            fs.unlinkSync(imagePath);
        }
        
        // Eliminar de BD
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
        
        if (!post) {
            return res.status(404).json({ error: 'Publicación no encontrada' });
        }
        
        if (post.usuario_id !== req.session.userId) {
            return res.status(403).json({ error: 'No tienes permiso' });
        }
        
        // Obtener el orden actual
        const imagenesActuales = await Imagen.count({ where: { publicacion_id: postId } });
        
        // Procesar nuevas imágenes
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            let finalPath = `/uploads/${file.filename}`;
            let watermarkText = null;
            
            // Optimizar imagen
            const optimizedPath = path.join(__dirname, '../../public/uploads', `opt_${file.filename}`);
            await sharp(file.path)
                .resize(1920, 1080, { fit: 'inside', withoutEnlargement: true })
                .jpeg({ quality: 85 })
                .toFile(optimizedPath);
            
            // Aplicar marca de agua si corresponde
            if (licencia === 'copyright' && marca_agua_texto && marca_agua_texto.trim()) {
                const watermarkedPath = path.join(__dirname, '../../public/uploads', `wm_${file.filename}`);
                await applyWatermark(optimizedPath, watermarkedPath, marca_agua_texto);
                fs.unlinkSync(optimizedPath);
                finalPath = `/uploads/wm_${file.filename}`;
                watermarkText = marca_agua_texto;
            } else {
                finalPath = `/uploads/opt_${file.filename}`;
            }
            
            fs.unlinkSync(file.path);
            
            await Imagen.create({
                publicacion_id: postId,
                url: finalPath,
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

