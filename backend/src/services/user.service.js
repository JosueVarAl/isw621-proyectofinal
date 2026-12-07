const AppError = require('../utils/AppError');
const userRepository = require('../repositories/user.repository');

// Reglas de negocio para que el administrador gestione usuarios.
const userService = {
  // Arma los filtros (rol, activo, búsqueda por nombre o correo) y devuelve la página pedida.
  async list(query) {
    const filter = {};
    if (query.role) filter.role = query.role;
    if (query.isActive !== undefined) filter.isActive = query.isActive === 'true';
    if (query.search) {
      // Escapa caracteres especiales como ( o * para que la búsqueda los tome como texto normal
      // y no rompa la expresión regular.
      const search = String(query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const page = Number(query.page || 1);
    const limit = Number(query.limit || 20);
    const { items, total } = await userRepository.findPaginated(filter, { page, limit });
    // toSafeJSON quita datos privados como la contraseña antes de responder.
    return {
      items: items.map((u) => u.toSafeJSON()),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  },

  // Cambia el rol de un usuario. Un admin no puede quitarse su propio rol de admin.
  async updateRole(targetUserId, role, adminUser) {
    if (targetUserId === adminUser.id && role !== 'administrator') {
      throw new AppError('Administrators cannot demote themselves', 400, 'SELF_DEMOTION_BLOCKED');
    }
    const updated = await userRepository.updateById(targetUserId, { role });
    if (!updated) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    return updated.toSafeJSON();
  },

  // Activa o desactiva una cuenta. Un admin no puede desactivarse a sí mismo.
  async updateStatus(targetUserId, isActive, adminUser) {
    if (targetUserId === adminUser.id && !isActive) {
      throw new AppError('Administrators cannot deactivate themselves', 400, 'SELF_DEACTIVATION_BLOCKED');
    }
    const updated = await userRepository.updateById(targetUserId, { isActive });
    if (!updated) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    return updated.toSafeJSON();
  },
};

module.exports = userService;
