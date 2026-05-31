const express = require('express');
const router = express.Router();
const postController = require('../controllers/postController');
const { isAuthenticated } = require('../middleware/auth');
const upload = require('../middleware/upload');

// Rutas protegidas (requieren autenticación)
router.get('/posts/create', isAuthenticated, postController.showCreateForm);
router.post('/posts/create', isAuthenticated, upload.array('images', 10), postController.createPost);
router.get('/my-posts', isAuthenticated, postController.myPosts);
router.get('/posts/:id/edit', isAuthenticated, postController.showEditForm);
router.post('/posts/:id/update', isAuthenticated, postController.updatePost);
router.delete('/posts/:id/delete', isAuthenticated, postController.deletePost);
router.delete('/posts/image/:imageId/delete', isAuthenticated, postController.deleteImage);
router.post('/posts/:id/add-images', isAuthenticated, upload.array('images', 10), postController.addImages);


// Rutas públicas
router.get('/posts/:id', postController.viewPost);

module.exports = router;