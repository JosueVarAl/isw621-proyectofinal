const AppError = require('../utils/AppError');
const Event = require('../models/Event');
const { invokeSignedApiGateway } = require('../utils/sigv4');
const { createPresignedDownloadUrl } = require('../config/s3');
const reportRepository = require('../repositories/report.repository');

// Lógica de reportes. El PDF/CSV NO se genera aquí: lo hace la Lambda aparte de Express.
const reportService = {
  // Pide a la Lambda el reporte de un evento y guarda el registro en MongoDB.
  async generateEventReport(eventId, { format = 'pdf' }, user) {
    const event = await Event.findById(eventId);
    if (!event) throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');

    // Solo el dueño del evento o un admin pueden pedir su reporte.
    if (user.role !== 'administrator' && String(event.organizer) !== user.id) {
      throw new AppError('Not authorized to generate reports for this event', 403, 'FORBIDDEN');
    }

    // RC-01 y RC-02: llama a la Lambda a través de API Gateway. La petición va firmada (SigV4)
    // con los permisos del servidor, así nadie de afuera puede usar ese endpoint.
    const lambdaResult = await invokeSignedApiGateway({
      path: '/reports/generate',
      method: 'POST',
      body: {
        eventId: String(event._id),
        organizerId: String(event.organizer),
        requestedBy: user.id,
        format,
      },
    });

    const log = await reportRepository.create({
      reportId: lambdaResult.reportId,
      event: event._id,
      organizer: event.organizer,
      requestedBy: user.id,
      type: 'on-demand',
      format: lambdaResult.format || format,
      bucket: lambdaResult.bucket,
      s3Key: lambdaResult.key,
      summary: lambdaResult.summary || {},
    });

    // Link temporal de descarga (15 minutos), porque el bucket de S3 es privado.
    const downloadUrl =
      lambdaResult.downloadUrl || (await createPresignedDownloadUrl(lambdaResult.key, 900));

    return {
      report: log,
      downloadUrl,
    };
  },

  // Historial de reportes: el admin ve todos y el organizador solo los suyos.
  async listReports(user) {
    const rows =
      user.role === 'administrator'
        ? await reportRepository.findAll()
        : await reportRepository.findByOrganizer(user.id);

    const enriched = await Promise.all(
      rows.map(async (row) => {
        const obj = row.toObject();
        try {
          obj.downloadUrl = await createPresignedDownloadUrl(obj.s3Key, 900);
        } catch {
          obj.downloadUrl = null;
        }
        return obj;
      })
    );
    return enriched;
  },
};

module.exports = reportService;
