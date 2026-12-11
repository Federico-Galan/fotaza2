const express = require("express");
const router = express.Router();
const userController = require('../controllers/userController');
const { isAuthenticated } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');

// Almacenar en memoria para compatibilidad con Vercel y Supabase Storage
const uploadAvatar = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowed = /jpeg|jpg|png|gif|webp/;
        const ext = allowed.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowed.test(file.mimetype);
        if (ext && mimetype) {
            cb(null, true);
        } else {
            cb(new Error('Solo imágenes (jpeg, jpg, png, gif, webp)'));
        }
    }
});



// Rutas protegidas (requieren autenticación)
router.get("/users", userController.listUsers);
router.get("/users/:id", userController.viewProfile);
router.get("/profile/edit", isAuthenticated, userController.showEditProfile);
router.post("/profile/edit", isAuthenticated, uploadAvatar.single('avatar'), userController.updateProfile);
router.post("/users/:id/follow", isAuthenticated, userController.followUser);
router.post("/users/:id/unfollow", isAuthenticated, userController.unfollowUser);
router.get("/following", isAuthenticated, userController.followingPosts);

module.exports = router;