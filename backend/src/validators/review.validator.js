const { z } = require('zod');

// Para crear: id de evento válido, nota entera de 1 a 5 y un comentario con texto.
const createReviewSchema = z.object({
  eventId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid eventId'),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(3).max(1500),
});

// Para editar: se puede mandar solo la nota, solo el comentario o los dos.
const updateReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5).optional(),
  comment: z.string().trim().min(3).max(1500).optional(),
});

// Para moderar: el admin dice si la oculta y, si quiere, el motivo.
const moderateReviewSchema = z.object({
  isModerated: z.boolean(),
  moderationReason: z.string().trim().max(300).optional().nullable(),
});

module.exports = { createReviewSchema, updateReviewSchema, moderateReviewSchema };
