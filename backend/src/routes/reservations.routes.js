const express = require('express');
const reservationController = require('../controllers/reservation.controller');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { validate } = require('../middlewares/validate');
const { createReservationSchema, cancelReservationSchema } = require('../validators/reservation.validator');

const router = express.Router();

router.post('/', authenticate, validate(createReservationSchema), reservationController.create);
router.get('/my', authenticate, reservationController.listMy);
router.get('/event/:eventId', authenticate, authorize('organizer', 'administrator'), reservationController.listForEvent);
router.patch('/:id/cancel', authenticate, validate(cancelReservationSchema), reservationController.cancel);

module.exports = router;
