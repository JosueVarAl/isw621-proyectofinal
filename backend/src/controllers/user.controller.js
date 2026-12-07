const asyncHandler = require('../utils/asyncHandler');
const userService = require('../services/user.service');

// Recibe la petición, llama al servicio y responde en JSON.
const userController = {
  // Lista los usuarios con paginación y filtros.
  list: asyncHandler(async (req, res) => {
    const { items, meta } = await userService.list(req.query);
    res.json({ success: true, data: items, meta });
  }),

  // Cambia el rol del usuario indicado en la URL.
  updateRole: asyncHandler(async (req, res) => {
    const updated = await userService.updateRole(req.params.id, req.body.role, req.user);
    res.json({ success: true, data: updated });
  }),

  // Activa o desactiva al usuario indicado en la URL.
  updateStatus: asyncHandler(async (req, res) => {
    const updated = await userService.updateStatus(req.params.id, req.body.isActive, req.user);
    res.json({ success: true, data: updated });
  }),
};

module.exports = userController;
