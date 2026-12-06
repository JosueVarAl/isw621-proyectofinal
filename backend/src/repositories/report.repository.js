const ReportLog = require('../models/ReportLog');

// Consultas a MongoDB del historial de reportes.
const reportRepository = {
  // Guarda el registro de un reporte nuevo.
  create(data) {
    return ReportLog.create(data);
  },

  // Últimos 50 reportes de los eventos de un organizador.
  findByOrganizer(organizerId) {
    return ReportLog.find({ organizer: organizerId })
      .populate('event', 'title startDate')
      .sort({ createdAt: -1 })
      .limit(50);
  },

  // Últimos 100 reportes de toda la plataforma (para el admin).
  findAll() {
    return ReportLog.find({})
      .populate('event', 'title startDate')
      .populate('organizer', 'name email')
      .sort({ createdAt: -1 })
      .limit(100);
  },
};

module.exports = reportRepository;
