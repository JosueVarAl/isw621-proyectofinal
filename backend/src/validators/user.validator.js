const { z } = require('zod');

// Solo deja cambiar el rol a uno de los tres que existen.
const updateUserRoleSchema = z.object({
  role: z.enum(['administrator', 'organizer', 'attendee']),
});

// Para activar o desactivar una cuenta hay que mandar true o false.
const updateUserStatusSchema = z.object({
  isActive: z.boolean(),
});

module.exports = { updateUserRoleSchema, updateUserStatusSchema };
