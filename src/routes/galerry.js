const express = require('express');
const router = express.Router();

router.get('/gallery', (req, res) => {
    res.send('Bienvenido a la galería de imágenes');
});

router.get('/gallery/:id', (req, res) => {
    const imageId = req.params.id;
    res.send(`Detalles de la imagen con ID: ${imageId}`);
});


module.exports = router;