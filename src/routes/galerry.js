const express = require('express');
const router = express.Router();

router.get('/gallery', (req, res) => {
    res.render('gallery', { 
        title: 'Galería',
        user: req.session.userId ? {
            id: req.session.userId,
            nombre: req.session.userNombre,
            email: req.session.userEmail,
            rol: req.session.userRole
        } : null
    });
});

router.get('/gallery/:id', (req, res) => {
    const imageId = req.params.id;
    res.render('gallery-detail', { 
        title: 'Detalle de imagen',
        imageId: imageId,
        user: req.session.userId ? {
            id: req.session.userId,
            nombre: req.session.userNombre,
            email: req.session.userEmail,
            rol: req.session.userRole
        } : null
    });
});

module.exports = router;