const User = require('../models/User');

// Aquí van solo las consultas a la colección de usuarios en MongoDB.
const userRepository = {
  // Trae una página de usuarios y, al mismo tiempo, cuenta cuántos hay en total.
  async findPaginated(filter, { page = 1, limit = 20 }) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);
    return { items, total };
  },

  // Busca un usuario por su id.
  findById(id) {
    return User.findById(id);
  },

  // Actualiza un usuario y devuelve la versión ya cambiada, revisando las reglas del modelo.
  updateById(id, data) {
    return User.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  },
};

module.exports = userRepository;
