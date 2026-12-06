const { z } = require('zod');

// El reporte puede pedirse en PDF o CSV. Si no se indica, se genera en PDF.
const generateReportSchema = z.object({
  format: z.enum(['pdf', 'csv']).optional().default('pdf'),
});

module.exports = { generateReportSchema };
