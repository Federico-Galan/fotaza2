const express = require('express');
const router = express.Router();
const { 
    showRegister, 
    showLogin, 
    register, 
    login, 
    logout 
} = require('../controllers/authController');
const { isGuest, isAuthenticated } = require('../middleware/auth');

// Mostrar formularios
router.get('/register', isGuest, (req, res) => {
    res.render('auth/register', { 
        title: 'Registro',
        error: req.query.error,
        success: req.query.success,
        user: null  // Usuario no logueado en registro
    });
});

router.get('/login', isGuest, (req, res) => {
    res.render('auth/login', { 
        title: 'Iniciar Sesión',
        error: req.query.error,
        user: null  // Usuario no logueado en login
    });
});

// Procesar formularios
router.post('/register', register);
router.post('/login', login);

// Cerrar sesión
router.get('/logout', isAuthenticated, logout);

module.exports = router;