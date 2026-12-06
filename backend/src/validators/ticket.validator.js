const { z } = require('zod');

const verifyTicketSchema = z.object({
  ticketCode: z.string().trim().min(6).max(120),
});

module.exports = { verifyTicketSchema };
