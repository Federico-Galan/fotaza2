const express = require("express");
const router = express.Router();
const userController = require('../controllers/userController');
const { isAuthenticated } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configurar upload de avatares
const avatarDir = path.join(__dirname, '../../public/uploads/avatars');
if (!fs.existsSync(avatarDir)) {
    fs.mkdirSync(avatarDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, avatarDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'avatar_' + req.session.userId + '_' + uniqueSuffix + path.extname(file.originalname));
    }
});

const uploadAvatar = multer({ 
    storage: storage,
    limits: { fileSize: 2 * 1024 * 1024 }, 
    fileFilter: (req, file, cb) => {
        const allowed = /jpeg|jpg|png|gif/;
        const ext = allowed.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowed.test(file.mimetype);
        if (ext && mimetype) {
            cb(null, true);
        } else {
            cb(new Error('Solo imágenes (jpeg, jpg, png, gif)'));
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