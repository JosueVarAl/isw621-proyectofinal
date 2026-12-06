const AppError = require('../utils/AppError');
const categoryRepository = require('../repositories/category.repository');

function slugify(text) {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const categoryService = {
  list(includeInactive = false) {
    return categoryRepository.findAll(!includeInactive);
  },

  async create({ name, description }) {
    return categoryRepository.create({
      name,
      slug: slugify(name),
      description: description || '',
    });
  },

  async update(id, payload) {
    const data = { ...payload };
    if (data.name) data.slug = slugify(data.name);
    const updated = await categoryRepository.updateById(id, data);
    if (!updated) throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
    return updated;
  },

  async remove(id) {
    const deleted = await categoryRepository.deleteById(id);
    if (!deleted) throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
    return { deleted: true, id };
  },
};

module.exports = categoryService;
