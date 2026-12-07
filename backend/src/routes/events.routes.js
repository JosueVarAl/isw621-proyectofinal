const express = require('express');
const eventController = require('../controllers/event.controller');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { validate } = require('../middlewares/validate');
const {
  createEventSchema,
  updateEventSchema,
  imageUploadSchema,
  listEventsQuerySchema,
} = require('../validators/event.validator');

const router = express.Router();

router.get('/', validate(listEventsQuerySchema, 'query'), eventController.list);
router.get('/:id', eventController.getById);

router.post('/', authenticate, authorize('organizer', 'administrator'), validate(createEventSchema), eventController.create);
router.patch('/:id', authenticate, authorize('organizer', 'administrator'), validate(updateEventSchema), eventController.update);
router.patch('/:id/publish', authenticate, authorize('organizer', 'administrator'), eventController.publish);
router.patch('/:id/cancel', authenticate, authorize('organizer', 'administrator'), eventController.cancel);
router.post(
  '/:id/image-upload-url',
  authenticate,
  authorize('organizer', 'administrator'),
  validate(imageUploadSchema),
  eventController.requestImageUploadUrl
);

module.exports = router;
