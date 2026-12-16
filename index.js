const express = require("express");
const path = require("path");
const app = express();
const port = process.env.PORT || 3000;
const sessionMiddleware = require("./src/middleware/session");
const { userToViews } = require("./src/middleware/auth");

// Middleware
app.use(express.static(path.join(__dirname, "public")));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Sesión
app.use(sessionMiddleware);
app.use(userToViews);

app.set("view engine", "pug");
app.set("views", path.join(__dirname, "src", "views"));

// Routes
const userRoutes = require("./src/routes/user");
const galleryRoutes = require("./src/routes/galerry");
const indexRoutes = require("./src/routes/home");
const authRoutes = require("./src/routes/auth");
const postsRoutes = require("./src/routes/posts");
const commentsRoutes = require("./src/routes/comments");
const ratingsRoutes = require("./src/routes/ratings");
const reportsRoutes = require("./src/routes/reports");
const notificationsRoutes = require('./src/routes/notifications');
const interestsRoutes = require('./src/routes/interests');
const collectionsRoutes = require('./src/routes/collections');

app.use(reportsRoutes);
app.use(ratingsRoutes);
app.use(commentsRoutes);
app.use(indexRoutes);
app.use(userRoutes);
app.use(galleryRoutes);
app.use(authRoutes);
app.use(postsRoutes);
app.use(notificationsRoutes);
app.use(interestsRoutes);
app.use(collectionsRoutes);

app.use((req, res) => {
    res.status(404).render("404", { 
        title: "404 - Página no encontrada",
        user: req.session && req.session.userId ? {
            id: req.session.userId,
            nombre: req.session.userNombre
        } : null
    });
});

app.use((err, req, res, next) => {
    console.error("Error en petición:", err);
    if (err.name === "MulterError" || (err.message && /Solo (se permiten )?imágenes/i.test(err.message))) {
        const message = err.code === "LIMIT_FILE_SIZE"
            ? "El archivo supera el tamaño máximo permitido"
            : err.message;
        if (req.path.startsWith("/api/") || req.headers["x-requested-with"] === "XMLHttpRequest") {
            return res.status(400).json({ success: false, error: message });
        }
        if (req.path === "/posts/create") return res.redirect(`/posts/create?error=${encodeURIComponent(message)}`);
        if (req.path === "/profile/edit") return res.redirect(`/profile/edit?error=${encodeURIComponent(message)}`);
        return res.status(400).send(message);
    }
    res.status(500).send("Error interno del servidor");
});

app.listen(port, () => {
    console.log(`Pagina Express iniciada en http://localhost:${port}`);
});
