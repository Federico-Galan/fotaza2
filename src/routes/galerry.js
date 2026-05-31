const express = require('express');
const router = express.Router();
const galleryController = require('../controllers/galleryController');

// Ruta principal de galería
router.get('/gallery', galleryController.showGallery);
router.get('/gallery/image/:id', galleryController.viewImage);

module.exports = router;