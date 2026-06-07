const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const { isAuthenticated } = require('../middleware/auth');

// Todas las rutas requieren autenticación
router.get('/notifications', isAuthenticated, notificationController.getNotifications);
router.post('/notifications/:id/read', isAuthenticated, notificationController.markAsRead);
router.post('/notifications/read-all', isAuthenticated, notificationController.markAllAsRead);
router.get('/api/notifications/unread-count', notificationController.getUnreadCount);

module.exports = router;