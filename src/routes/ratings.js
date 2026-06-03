const express = require('express');
const router = express.Router();
const ratingController = require('../controllers/ratingController');
const { isAuthenticated } = require('../middleware/auth');

// Ruta pública (obtener valoración)
router.get('/api/ratings/:imagenId', ratingController.getRating);

// Ruta protegida (valorar imagen)
router.post('/api/ratings/:imagenId', isAuthenticated, ratingController.rateImage);

module.exports = router;