const mongoose = require('mongoose');

// Registro de cada reporte generado: de qué evento, quién lo pidió
// y dónde quedó guardado el archivo en S3 (bucket + key).
const reportLogSchema = new mongoose.Schema(
  {
    reportId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      default: null,
      index: true,
    },
    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    // on-demand = lo pidió alguien; scheduled = lo generó el cron automático.
    type: {
      type: String,
      enum: ['on-demand', 'scheduled'],
      default: 'on-demand',
      index: true,
    },
    format: {
      type: String,
      enum: ['pdf', 'csv', 'json'],
      default: 'pdf',
    },
    bucket: {
      type: String,
      required: true,
    },
    s3Key: {
      type: String,
      required: true,
    },
    summary: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ReportLog', reportLogSchema);
