const { Usuario } = require('../models');
const bcrypt = require('bcrypt');

// Mostrar formulario de registro
const showRegister = (req, res) => {
    res.render('auth/register', { 
        title: 'Registro Fotaza2',
        error: req.query.error,
        success: req.query.success
    });
};

// Mostrar formulario de login
const showLogin = (req, res) => {
    res.render('auth/login', { 
        title: 'Iniciar Sesión',
        error: req.query.error 
    });
};

// Procesar registro
const register = async (req, res) => {
    try {
        const { nombre, email, password, confirm_password } = req.body;
        
        // Validaciones
        if (!nombre || !email || !password) {
            return res.redirect('/register?error=Todos los campos son obligatorios');
        }
        
        if (password !== confirm_password) {
            return res.redirect('/register?error=Las contraseñas no coinciden');
        }
        
        if (password.length < 6) {
            return res.redirect('/register?error=La contraseña debe tener al menos 6 caracteres');
        }
        
        // Verificar si el email ya existe
        const existingUser = await Usuario.findOne({ where: { email } });
        if (existingUser) {
            return res.redirect('/register?error=El email ya está registrado');
        }
        
        // Encriptar contraseña
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // Crear usuario
        const user = await Usuario.create({
            nombre,
            email,
            password: hashedPassword,
            rol: 'usuario',
            activo: true,
            publicaciones_bajadas: 0
        });
        
        // Iniciar sesión automáticamente
        req.session.userId = user.id;
        req.session.userNombre = user.nombre;
        req.session.userEmail = user.email;
        req.session.userRole = user.rol;
        
        res.redirect('/');
    } catch (error) {
        console.error('Error en registro:', error);
        res.redirect('/register?error=Error al registrar usuario');
    }
};

// Procesar login
const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        
        if (!email || !password) {
            return res.redirect('/login?error=Email y contraseña son obligatorios');
        }
        
        // Buscar usuario
        const user = await Usuario.findOne({ where: { email } });
        
        if (!user) {
            return res.redirect('/login?error=Usuario no encontrado');
        }
        
        // Verificar si la cuenta está activa
        if (!user.activo) {
            return res.redirect('/login?error=Tu cuenta ha sido desactivada. Contacta al administrador.');
        }
        
        // Verificar contraseña
        const validPassword = await bcrypt.compare(password, user.password);
        
        if (!validPassword) {
            return res.redirect('/login?error=Contraseña incorrecta');
        }
        
        // Guardar datos en sesión
        req.session.userId = user.id;
        req.session.userNombre = user.nombre;
        req.session.userEmail = user.email;
        req.session.userRole = user.rol;
        
        res.redirect('/');
    } catch (error) {
        console.error('Error en login:', error);
        res.redirect('/login?error=Error al iniciar sesión');
    }
};

// Cerrar sesión
const logout = (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error('Error al cerrar sesión:', err);
        }
        res.redirect('/');
    });
};

module.exports = {
    showRegister,
    showLogin,
    register,
    login,
    logout
};