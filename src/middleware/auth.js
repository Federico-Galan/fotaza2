const wantsJson = (req) =>
    req.path.startsWith('/api/') ||
    req.headers['x-requested-with'] === 'XMLHttpRequest' ||
    (req.headers.accept && req.headers.accept.includes('application/json'));

// Verificar si el usuario está autenticado
function isAuthenticated(req, res, next) {
    if (req.session && req.session.userId) {
        return next();
    }
    if (wantsJson(req)) {
        return res.status(401).json({ success: false, error: 'Debes iniciar sesión' });
    }
    res.redirect('/login?error=Debes iniciar sesión');
}

// Verificar si el usuario NO está autenticado (para login/register)
function isGuest(req, res, next) {
    if (!req.session || !req.session.userId) {
        return next();
    }
    res.redirect('/');
}

// Verificar si el usuario tiene rol de validador
function isValidator(req, res, next) {
    if (req.session && (req.session.userRole === 'validador' || req.session.userRole === 'admin')) {
        return next();
    }
    if (wantsJson(req)) {
        return res.status(403).json({ success: false, error: 'No tienes permisos para acceder a esta función' });
    }
    res.status(403).send('No tienes permisos para acceder a esta página');
}

// Verificar si el usuario es admin
function isAdmin(req, res, next) {
    if (req.session && req.session.userRole === 'admin') {
        return next();
    }
    if (wantsJson(req)) {
        return res.status(403).json({ success: false, error: 'No tienes permisos de administrador' });
    }
    res.status(403).send('No tienes permisos de administrador');
}

/* Pasar datos del usuario a todas las vistas*/
function userToViews(req, res, next) {
    res.locals.user = req.session.userId ? {
        id: req.session.userId,
        nombre: req.session.userNombre,
        email: req.session.userEmail,
        rol: req.session.userRole
    } : null;
    next();
}

module.exports = {
    isAuthenticated,
    isGuest,
    isValidator,
    isAdmin,
    userToViews
};