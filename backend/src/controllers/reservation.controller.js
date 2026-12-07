const asyncHandler = require('../utils/asyncHandler');
const reservationService = require('../services/reservation.service');

const reservationController = {
  create: asyncHandler(async (req, res) => {
    const result = await reservationService.create(req.body, req.user);
    res.status(201).json({ success: true, data: result });
  }),

  listMy: asyncHandler(async (req, res) => {
    const { items, meta } = await reservationService.listMy(req.user.id, req.query);
    res.json({ success: true, data: items, meta });
  }),

  listForEvent: asyncHandler(async (req, res) => {
    const { items, meta } = await reservationService.listForEvent(
      req.params.eventId,
      req.user,
      req.query
    );
    res.json({ success: true, data: items, meta });
  }),

  cancel: asyncHandler(async (req, res) => {
    const cancelled = await reservationService.cancel(req.params.id, req.user, req.body?.reason);
    res.json({ success: true, data: cancelled });
  }),
};

module.exports = reservationController;
