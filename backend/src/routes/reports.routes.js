const express = require('express');
const reportController = require('../controllers/report.controller');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { validate } = require('../middlewares/validate');
const { generateReportSchema } = require('../validators/report.validator');

const router = express.Router();

// Todas las rutas de reportes son para organizadores y administradores.
router.use(authenticate, authorize('organizer', 'administrator'));

// GET /api/reports -> historial de reportes
router.get('/', reportController.list);
// POST /api/reports/events/:eventId -> generar reporte de un evento
router.post('/events/:eventId', validate(generateReportSchema), reportController.generateForEvent);

module.exports = router;
