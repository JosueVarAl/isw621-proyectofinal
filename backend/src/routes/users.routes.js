const express = require('express');
const userController = require('../controllers/user.controller');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { validate } = require('../middlewares/validate');
const { updateUserRoleSchema, updateUserStatusSchema } = require('../validators/user.validator');

const router = express.Router();

// Todas estas rutas piden sesión iniciada y rol de administrador.
router.use(authenticate, authorize('administrator'));

// GET /api/users -> lista de usuarios
router.get('/', userController.list);
// PATCH /api/users/:id/role -> cambiar rol
router.patch('/:id/role', validate(updateUserRoleSchema), userController.updateRole);
// PATCH /api/users/:id/status -> activar o desactivar
router.patch('/:id/status', validate(updateUserStatusSchema), userController.updateStatus);

module.exports = router;
