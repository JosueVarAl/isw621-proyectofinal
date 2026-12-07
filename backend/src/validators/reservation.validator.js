const { z } = require('zod');

const createReservationSchema = z.object({
  eventId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid eventId'),
  quantity: z.coerce.number().int().min(1).max(10).optional().default(1),
});

const cancelReservationSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

module.exports = { createReservationSchema, cancelReservationSchema };
