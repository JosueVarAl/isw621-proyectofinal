const Category = require('../models/Category');

const categoryRepository = {
  findAll(onlyActive = true) {
    const filter = onlyActive ? { isActive: true } : {};
    return Category.find(filter).sort({ name: 1 });
  },
  findById(id) {
    return Category.findById(id);
  },
  create(data) {
    return Category.create(data);
  },
  updateById(id, data) {
    return Category.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  },
  deleteById(id) {
    return Category.findByIdAndDelete(id);
  },
};

module.exports = categoryRepository;
