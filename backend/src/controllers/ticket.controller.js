const asyncHandler = require('../utils/asyncHandler');
const ticketService = require('../services/ticket.service');

const ticketController = {
  listMy: asyncHandler(async (req, res) => {
    const tickets = await ticketService.listMy(req.user.id);
    res.json({ success: true, data: tickets });
  }),

  getByCode: asyncHandler(async (req, res) => {
    const ticket = await ticketService.getByCode(req.params.ticketCode, req.user);
    res.json({ success: true, data: ticket });
  }),

  verify: asyncHandler(async (req, res) => {
    const result = await ticketService.verifyAndCheckIn(req.body.ticketCode, req.user);
    res.json({ success: true, data: result });
  }),
};

module.exports = ticketController;
