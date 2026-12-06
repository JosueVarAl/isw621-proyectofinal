const asyncHandler = require('../utils/asyncHandler');
const eventService = require('../services/event.service');

const eventController = {
  list: asyncHandler(async (req, res) => {
    const { items, meta } = await eventService.list(req.query);
    res.json({ success: true, data: items, meta });
  }),

  getById: asyncHandler(async (req, res) => {
    const event = await eventService.getById(req.params.id);
    res.json({ success: true, data: event });
  }),

  create: asyncHandler(async (req, res) => {
    const event = await eventService.create(req.body, req.user);
    res.status(201).json({ success: true, data: event });
  }),

  update: asyncHandler(async (req, res) => {
    const event = await eventService.update(req.params.id, req.body, req.user);
    res.json({ success: true, data: event });
  }),

  publish: asyncHandler(async (req, res) => {
    const event = await eventService.publish(req.params.id, req.user);
    res.json({ success: true, data: event });
  }),

  cancel: asyncHandler(async (req, res) => {
    const event = await eventService.cancel(req.params.id, req.user);
    res.json({ success: true, data: event });
  }),

  requestImageUploadUrl: asyncHandler(async (req, res) => {
    const presigned = await eventService.requestImageUploadUrl(req.params.id, req.body, req.user);
    res.json({ success: true, data: presigned });
  }),
};

module.exports = eventController;
