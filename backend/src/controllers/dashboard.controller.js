const asyncHandler = require('../utils/asyncHandler');
const dashboardService = require('../services/dashboard.service');

// Recibe la petición, llama al servicio y responde en JSON.
const dashboardController = {
  // Usa el id del usuario logueado, así nadie puede ver el dashboard de otro organizador.
  organizer: asyncHandler(async (req, res) => {
    const stats = await dashboardService.getOrganizerDashboard(req.user.id);
    res.json({ success: true, data: stats });
  }),

  // Dashboard general del admin.
  admin: asyncHandler(async (_req, res) => {
    const stats = await dashboardService.getAdminDashboard();
    res.json({ success: true, data: stats });
  }),
};

module.exports = dashboardController;
