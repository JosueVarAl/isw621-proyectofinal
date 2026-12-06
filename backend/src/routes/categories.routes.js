const express = require('express');
const categoryController = require('../controllers/category.controller');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { validate } = require('../middlewares/validate');
const { createCategorySchema, updateCategorySchema } = require('../validators/category.validator');

const router = express.Router();

router.get('/', categoryController.list);
router.post('/', authenticate, authorize('administrator'), validate(createCategorySchema), categoryController.create);
router.patch('/:id', authenticate, authorize('administrator'), validate(updateCategorySchema), categoryController.update);
router.delete('/:id', authenticate, authorize('administrator'), categoryController.remove);

module.exports = router;
