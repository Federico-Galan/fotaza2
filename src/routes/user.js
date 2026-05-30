const express = require("express");
const router = express.Router();

router.get("/users", (req, res) => {
    res.render('users', { 
        title: 'Usuarios',
        user: req.session.userId ? {
            id: req.session.userId,
            nombre: req.session.userNombre,
            email: req.session.userEmail,
            rol: req.session.userRole
        } : null
    });
});

router.get("/users/:id", (req, res) => {
    const userId = req.params.id;
    res.render('user-detail', { 
        title: 'Perfil de usuario',
        userId: userId,
        user: req.session.userId ? {
            id: req.session.userId,
            nombre: req.session.userNombre,
            email: req.session.userEmail,
            rol: req.session.userRole
        } : null
    });
});

module.exports = router;