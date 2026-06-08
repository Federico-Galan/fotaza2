const express = require('express');
const router = express.Router();
const interestController = require('../controllers/interestController');
const { isAuthenticated } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configurar directorio para versiones sin marca de agua
const watermarkFreeDir = path.join(__dirname, '../../public/uploads/watermark-free');
if (!fs.existsSync(watermarkFreeDir)) {
    fs.mkdirSync(watermarkFreeDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, watermarkFreeDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'wf_' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024 }, 
    fileFilter: (req, file, cb) => {
        const allowed = /jpeg|jpg|png|gif|webp/;
        const ext = allowed.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowed.test(file.mimetype);
        if (ext && mimetype) {
            cb(null, true);
        } else {
            cb(new Error('Solo imágenes'));
        }
    }
});

// Rutas
router.post('/api/interests/:imagenId', isAuthenticated, interestController.expressInterest);
router.get('/my-interests', isAuthenticated, interestController.getMyInterests);
router.post('/interests/:id/read', isAuthenticated, interestController.markAsRead);
router.post('/interests/:id/upload', isAuthenticated, upload.single('image'), interestController.uploadWatermarkFree);
router.get('/interests/:id/download', isAuthenticated, interestController.downloadWatermarkFree);

// Ruta para ver solicitudes enviadas
router.get('/my-sent-interests', isAuthenticated, interestController.getMySentInterests);

module.exports = router;