const express = require('express');
const router = express.Router();
const commentController = require('../controllers/commentController');
const { isAuthenticated } = require('../middleware/auth');

// Rutas públicas (solo lectura)
router.get('/api/comments/:imagenId', commentController.getComments);

// Rutas protegidas (requieren autenticación)
router.get('/my-reported-comments', isAuthenticated, commentController.getReportedCommentsForAuthor);
router.post('/api/comments/:imagenId', isAuthenticated, commentController.createComment);
router.delete('/api/comments/:comentarioId', isAuthenticated, commentController.deleteComment);
router.post('/api/comments/:comentarioId/report', isAuthenticated, commentController.reportComment);
router.post('/api/comments/:comentarioId/dismiss-reports', isAuthenticated, commentController.dismissCommentReports);
router.post('/api/posts/:publicacionId/toggle-comments', isAuthenticated, commentController.toggleComments);

module.exports = router;