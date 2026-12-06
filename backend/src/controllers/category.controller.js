const asyncHandler = require('../utils/asyncHandler');
const categoryService = require('../services/category.service');

const categoryController = {
  list: asyncHandler(async (req, res) => {
    const includeInactive = req.query.includeInactive === 'true';
    const items = await categoryService.list(includeInactive);
    res.json({ success: true, data: items });
  }),

  create: asyncHandler(async (req, res) => {
    const created = await categoryService.create(req.body);
    res.status(201).json({ success: true, data: created });
  }),

  update: asyncHandler(async (req, res) => {
    const updated = await categoryService.update(req.params.id, req.body);
    res.json({ success: true, data: updated });
  }),

  remove: asyncHandler(async (req, res) => {
    const result = await categoryService.remove(req.params.id);
    res.json({ success: true, data: result });
  }),
};

module.exports = categoryController;
