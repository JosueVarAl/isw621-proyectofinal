const AppError = require('../utils/AppError');
const Event = require('../models/Event');
const Reservation = require('../models/Reservation');
const reviewRepository = require('../repositories/review.repository');

// Reglas de negocio de reseñas y calificaciones (RF-07).
const reviewService = {
  // Crea una reseña solo si el evento existe y el usuario tiene una reserva confirmada.
  async create({ eventId, rating, comment }, user) {
    const event = await Event.findById(eventId);
    if (!event) throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');

    // Regla RF-07: solo quien tiene una reserva confirmada puede calificar el evento.
    const reservation = await Reservation.findOne({
      event: eventId,
      attendee: user.id,
      status: 'confirmed',
    });
    if (!reservation) {
      throw new AppError(
        'Only users with a confirmed reservation for this event can post a review',
        403,
        'RESERVATION_REQUIRED_FOR_REVIEW'
      );
    }

    // Solo se puede calificar un evento que ya terminó (si no tiene fecha de fin, se usa la de inicio).
    const eventEnd = event.endDate || event.startDate;
    if (eventEnd > new Date()) {
      throw new AppError('You can only review an event after it has ended', 400, 'EVENT_NOT_FINISHED');
    }

    let review;
    try {
      review = await reviewRepository.create({
        event: eventId,
        author: user.id,
        rating,
        comment,
      });
    } catch (err) {
      // 11000 es el error de Mongo por índice único: ya existe una reseña de este usuario.
      if (err.code === 11000) {
        throw new AppError('You have already reviewed this event', 409, 'ALREADY_REVIEWED');
      }
      throw err;
    }

    const stats = await reviewRepository.recomputeEventRating(eventId);
    return { review, ratingSummary: stats };
  },

  // Devuelve las reseñas de un evento junto con su promedio de notas.
  async listByEvent(eventId, query) {
    const page = Number(query.page || 1);
    const limit = Number(query.limit || 10);
    const [event, { items, total }] = await Promise.all([
      Event.findById(eventId).select('averageRating ratingsCount'),
      reviewRepository.findByEvent(eventId, { page, limit }),
    ]);

    if (!event) throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');

    return {
      items,
      summary: {
        averageRating: event.averageRating,
        ratingsCount: event.ratingsCount,
      },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  },

  // Lista completa para el panel de moderación del admin.
  async listAllForModeration(query) {
    const page = Number(query.page || 1);
    const limit = Number(query.limit || 20);
    const { items, total } = await reviewRepository.findAllForModeration({ page, limit });
    return {
      items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  },

  // Edita una reseña. Solo el autor puede editar la suya.
  async update(reviewId, payload, user) {
    const review = await reviewRepository.findById(reviewId);
    if (!review) throw new AppError('Review not found', 404, 'REVIEW_NOT_FOUND');
    if (String(review.author._id || review.author) !== user.id) {
      throw new AppError('You can only edit your own reviews', 403, 'FORBIDDEN');
    }

    if (payload.rating !== undefined) review.rating = payload.rating;
    if (payload.comment !== undefined) review.comment = payload.comment;
    await review.save();

    const stats = await reviewRepository.recomputeEventRating(review.event);
    return { review, ratingSummary: stats };
  },

  // Borra una reseña. Puede hacerlo el autor o un administrador.
  async remove(reviewId, user) {
    const review = await reviewRepository.findById(reviewId);
    if (!review) throw new AppError('Review not found', 404, 'REVIEW_NOT_FOUND');

    const isOwner = String(review.author._id || review.author) === user.id;
    if (!isOwner && user.role !== 'administrator') {
      throw new AppError('You are not authorized to delete this review', 403, 'FORBIDDEN');
    }

    await reviewRepository.deleteById(reviewId);
    const stats = await reviewRepository.recomputeEventRating(review.event);
    return { deleted: true, id: reviewId, ratingSummary: stats };
  },

  // El admin oculta o vuelve a mostrar una reseña y se recalcula el promedio.
  async moderate(reviewId, { isModerated, moderationReason }, adminUser) {
    const review = await reviewRepository.findById(reviewId);
    if (!review) throw new AppError('Review not found', 404, 'REVIEW_NOT_FOUND');

    review.isModerated = isModerated;
    review.moderationReason = isModerated ? moderationReason || 'Hidden by administrator' : null;
    review.moderatedBy = isModerated ? adminUser.id : null;
    await review.save();

    const stats = await reviewRepository.recomputeEventRating(review.event);
    return { review, ratingSummary: stats };
  },
};

module.exports = reviewService;
