const express = require('express');
const dashboardController = require('../controllers/dashboard.controller');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');

const router = express.Router();

// GET /api/dashboard/organizer -> organizadores (y admin)
router.get('/organizer', authenticate, authorize('organizer', 'administrator'), dashboardController.organizer);

module.exports = router;
