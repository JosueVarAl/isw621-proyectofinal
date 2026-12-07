const mongoose = require('mongoose');
const Review = require('../models/Review');
const Event = require('../models/Event');

// Consultas a MongoDB de las reseñas.
const reviewRepository = {
  // Guarda una reseña nueva.
  create(data) {
    return Review.create(data);
  },

  // Busca una reseña y trae el nombre y correo de quien la escribió.
  findById(id) {
    return Review.findById(id).populate('author', 'name email');
  },

  // Reseñas de un evento, paginadas. Por defecto no muestra las ocultadas por el admin.
  async findByEvent(eventId, { page = 1, limit = 10, includeModerated = false }) {
    const filter = { event: eventId };
    if (!includeModerated) filter.isModerated = false;

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Review.find(filter)
        .populate('author', 'name avatarUrl')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Review.countDocuments(filter),
    ]);
    return { items, total };
  },

  // Todas las reseñas (también las ocultas) para que el admin las revise.
  async findAllForModeration({ page = 1, limit = 20 }) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Review.find({})
        .populate('author', 'name email')
        .populate('event', 'title')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Review.countDocuments({}),
    ]);
    return { items, total };
  },

  // Borra una reseña.
  deleteById(id) {
    return Review.findByIdAndDelete(id);
  },

  // Recalcula el promedio y la cantidad de notas del evento con una agregación de Mongo
  // ($match filtra las reseñas visibles y $group saca el promedio y el conteo).
  // El resultado se guarda en el evento para no calcularlo cada vez que alguien lo abre.
  async recomputeEventRating(eventId) {
    const agg = await Review.aggregate([
      {
        $match: {
          event: new mongoose.Types.ObjectId(eventId),
          isModerated: false,
        },
      },
      {
        $group: {
          _id: '$event',
          averageRating: { $avg: '$rating' },
          ratingsCount: { $sum: 1 },
        },
      },
    ]);

    const averageRating = agg[0] ? Number(agg[0].averageRating.toFixed(2)) : 0;
    const ratingsCount = agg[0] ? agg[0].ratingsCount : 0;

    await Event.findByIdAndUpdate(eventId, { averageRating, ratingsCount });
    return { averageRating, ratingsCount };
  },
};

module.exports = reviewRepository;
