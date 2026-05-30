const express = require('express');
const router = express.Router();

router.get('/', (req, res) => {
    res.render('home', { 
        title: 'Página de inicio',
        user: req.session.userId ? {
            id: req.session.userId,
            nombre: req.session.userNombre,
            email: req.session.userEmail,
            rol: req.session.userRole
        } : null
    });
});

module.exports = router;