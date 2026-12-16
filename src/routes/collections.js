const express = require('express');
const router = express.Router();
const collectionController = require('../controllers/collectionController');
const { isAuthenticated } = require('../middleware/auth');

// Vistas privadas del usuario (solo el propietario puede ver sus colecciones/favoritos)
router.get('/collections', isAuthenticated, collectionController.listCollections);
router.post('/collections', isAuthenticated, collectionController.createCollection);
router.get('/collections/:id', isAuthenticated, collectionController.viewCollection);
router.delete('/collections/:id', isAuthenticated, collectionController.deleteCollection);

// API para guardar / quitar publicaciones de colecciones y favoritos
router.post('/api/collections/add-post', isAuthenticated, collectionController.addPostToCollection);
router.delete('/api/collections/:id/posts/:postId', isAuthenticated, collectionController.removePostFromCollection);
router.post('/api/favorites/:postId/toggle', isAuthenticated, collectionController.toggleFavorite);

module.exports = router;
