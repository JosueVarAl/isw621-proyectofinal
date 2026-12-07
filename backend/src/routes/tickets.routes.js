const express = require('express');
const ticketController = require('../controllers/ticket.controller');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { validate } = require('../middlewares/validate');
const { verifyTicketSchema } = require('../validators/ticket.validator');

const router = express.Router();

router.get('/my', authenticate, ticketController.listMy);
router.post('/verify', authenticate, authorize('organizer', 'administrator'), validate(verifyTicketSchema), ticketController.verify);
router.get('/:ticketCode', authenticate, ticketController.getByCode);

module.exports = router;
