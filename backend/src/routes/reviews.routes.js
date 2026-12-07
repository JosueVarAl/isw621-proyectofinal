const express = require('express');
const reviewController = require('../controllers/review.controller');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { validate } = require('../middlewares/validate');
const {
  createReviewSchema,
  updateReviewSchema,
  moderateReviewSchema,
} = require('../validators/review.validator');

const router = express.Router();

// Ver las reseñas de un evento es público.
router.get('/event/:eventId', reviewController.listByEvent);
// Panel de moderación: solo administradores.
router.get('/moderation', authenticate, authorize('administrator'), reviewController.listAllForModeration);

// Crear, editar y borrar piden sesión iniciada.
router.post('/', authenticate, validate(createReviewSchema), reviewController.create);
router.patch('/:id', authenticate, validate(updateReviewSchema), reviewController.update);
router.delete('/:id', authenticate, reviewController.remove);
// Moderar una reseña: solo administradores.
router.patch(
  '/:id/moderate',
  authenticate,
  authorize('administrator'),
  validate(moderateReviewSchema),
  reviewController.moderate
);

module.exports = router;
