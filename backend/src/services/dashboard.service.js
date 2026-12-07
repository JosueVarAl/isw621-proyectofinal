const dashboardRepository = require('../repositories/dashboard.repository');

// Capa de servicio de los dashboards. Por ahora solo pasa la llamada al repositorio.
const dashboardService = {
  // Estadísticas de los eventos del organizador que inició sesión.
  getOrganizerDashboard(organizerId) {
    return dashboardRepository.getOrganizerStats(organizerId);
  },

  // Estadísticas generales para el administrador.
  getAdminDashboard() {
    return dashboardRepository.getAdminStats();
  },
};

module.exports = dashboardService;
