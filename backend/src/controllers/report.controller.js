const asyncHandler = require('../utils/asyncHandler');
const reportService = require('../services/report.service');

// Recibe la petición, llama al servicio y responde en JSON.
const reportController = {
  // Genera un reporte nuevo de un evento.
  generateForEvent: asyncHandler(async (req, res) => {
    const result = await reportService.generateEventReport(req.params.eventId, req.body, req.user);
    res.status(201).json({ success: true, data: result });
  }),

  // Lista los reportes ya generados con su link de descarga.
  list: asyncHandler(async (req, res) => {
    const reports = await reportService.listReports(req.user);
    res.json({ success: true, data: reports });
  }),
};

module.exports = reportController;
