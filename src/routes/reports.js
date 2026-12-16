const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { isAuthenticated, isValidator } = require('../middleware/auth');

// Denunciar imagen (requiere autenticación)
router.post('/api/reports/image/:imagenId', isAuthenticated, reportController.reportImage);

// Panel de validador (solo validadores y admin)
router.get('/admin/reports', isAuthenticated, isValidator, reportController.getPendingReports);
router.post('/admin/reports/:publicacionId/approve', isAuthenticated, isValidator, reportController.approveReport);
router.post('/admin/reports/:publicacionId/reject', isAuthenticated, isValidator, reportController.rejectReports);

module.exports = router;