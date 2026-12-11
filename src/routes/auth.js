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
router.get('/register', isGuest, showRegister);
router.get('/login', isGuest, showLogin);

// Procesar formularios
router.post('/register', isGuest, register);
router.post('/login', isGuest, login);

// Cerrar sesión
router.get('/logout', isAuthenticated, logout);

module.exports = router;