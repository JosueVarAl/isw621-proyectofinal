const asyncHandler = require('../utils/asyncHandler');
const reviewService = require('../services/review.service');

// Recibe la petición, llama al servicio y responde en JSON.
const reviewController = {
  // Publica una reseña nueva.
  create: asyncHandler(async (req, res) => {
    const result = await reviewService.create(req.body, req.user);
    res.status(201).json({ success: true, data: result });
  }),

  // Reseñas y promedio de un evento.
  listByEvent: asyncHandler(async (req, res) => {
    const result = await reviewService.listByEvent(req.params.eventId, req.query);
    res.json({ success: true, data: result.items, summary: result.summary, meta: result.meta });
  }),

  // Lista para moderación (solo admin).
  listAllForModeration: asyncHandler(async (req, res) => {
    const { items, meta } = await reviewService.listAllForModeration(req.query);
    res.json({ success: true, data: items, meta });
  }),

  // Edita la reseña propia.
  update: asyncHandler(async (req, res) => {
    const result = await reviewService.update(req.params.id, req.body, req.user);
    res.json({ success: true, data: result });
  }),

  // Borra una reseña.
  remove: asyncHandler(async (req, res) => {
    const result = await reviewService.remove(req.params.id, req.user);
    res.json({ success: true, data: result });
  }),

  // Oculta o muestra una reseña (solo admin).
  moderate: asyncHandler(async (req, res) => {
    const result = await reviewService.moderate(req.params.id, req.body, req.user);
    res.json({ success: true, data: result });
  }),
};

module.exports = reviewController;
