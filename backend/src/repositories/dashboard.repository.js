const mongoose = require('mongoose');
const User = require('../models/User');
const Event = require('../models/Event');
const Reservation = require('../models/Reservation');
const Review = require('../models/Review');
const Category = require('../models/Category');

// Estadísticas de los dashboards. Todo sale de agregaciones reales en MongoDB,
// no de números escritos a mano ni de traer colecciones enteras a memoria.
const dashboardRepository = {
  // Dashboard del organizador (RF-08): solo cuenta los eventos que él creó.
  async getOrganizerStats(organizerId) {
    const orgObjectId = new mongoose.Types.ObjectId(organizerId);
    const now = new Date();

    // Tres consultas al mismo tiempo: resumen de sus eventos, próximos eventos y lista de ids.
    // $group junta todos los eventos en uno solo y $cond cuenta cuántos hay de cada estado.
    const [eventSummary, upcomingEvents, eventIds] = await Promise.all([
      Event.aggregate([
        { $match: { organizer: orgObjectId } },
        {
          $group: {
            _id: null,
            totalEvents: { $sum: 1 },
            activeEvents: {
              $sum: { $cond: [{ $eq: ['$status', 'published'] }, 1, 0] },
            },
            draftEvents: {
              $sum: { $cond: [{ $eq: ['$status', 'draft'] }, 1, 0] },
            },
            cancelledEvents: {
              $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
            },
            totalCapacity: { $sum: '$maxCapacity' },
            totalAvailableSpots: { $sum: '$availableSpots' },
          },
        },
      ]),
      Event.find({ organizer: orgObjectId, status: 'published', startDate: { $gt: now } })
        .select('title startDate location maxCapacity availableSpots price averageRating')
        .sort({ startDate: 1 })
        .limit(10),
      Event.find({ organizer: orgObjectId }).distinct('_id'),
    ]);

    // Reservas de sus eventos agrupadas por estado (confirmadas / canceladas), con espacios y dinero.
    const reservationStats = await Reservation.aggregate([
      { $match: { event: { $in: eventIds } } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          spots: { $sum: '$quantity' },
          revenue: { $sum: '$totalAmount' },
        },
      },
    ]);

    // Detalle por evento: $lookup trae los datos del evento (como un JOIN)
    // y $project calcula el porcentaje de ocupación de cada uno.
    const reservationsByEvent = await Reservation.aggregate([
      { $match: { event: { $in: eventIds }, status: 'confirmed' } },
      {
        $group: {
          _id: '$event',
          reservationsCount: { $sum: 1 },
          spotsBooked: { $sum: '$quantity' },
          revenue: { $sum: '$totalAmount' },
        },
      },
      {
        $lookup: {
          from: 'events',
          localField: '_id',
          foreignField: '_id',
          as: 'eventInfo',
        },
      },
      { $unwind: '$eventInfo' },
      {
        $project: {
          eventId: '$_id',
          title: '$eventInfo.title',
          maxCapacity: '$eventInfo.maxCapacity',
          availableSpots: '$eventInfo.availableSpots',
          reservationsCount: 1,
          spotsBooked: 1,
          revenue: 1,
          occupancyRate: {
            $cond: [
              { $gt: ['$eventInfo.maxCapacity', 0] },
              {
                $round: [
                  {
                    $multiply: [
                      {
                        $divide: [
                          { $subtract: ['$eventInfo.maxCapacity', '$eventInfo.availableSpots'] },
                          '$eventInfo.maxCapacity',
                        ],
                      },
                      100,
                    ],
                  },
                  2,
                ],
              },
              0,
            ],
          },
        },
      },
      { $sort: { spotsBooked: -1 } },
    ]);

    // Si el organizador todavía no tiene eventos, todo queda en cero.
    const summary = eventSummary[0] || {
      totalEvents: 0,
      activeEvents: 0,
      draftEvents: 0,
      cancelledEvents: 0,
      totalCapacity: 0,
      totalAvailableSpots: 0,
    };

    // Ocupación general = espacios ocupados / capacidad total.
    const occupiedSpots = Math.max(0, summary.totalCapacity - summary.totalAvailableSpots);
    const occupancyPercentage =
      summary.totalCapacity > 0
        ? Number(((occupiedSpots / summary.totalCapacity) * 100).toFixed(2))
        : 0;

    const confirmed = reservationStats.find((r) => r._id === 'confirmed') || { count: 0, spots: 0, revenue: 0 };
    const cancelled = reservationStats.find((r) => r._id === 'cancelled') || { count: 0, spots: 0, revenue: 0 };

    return {
      overview: {
        createdEvents: summary.totalEvents,
        activeEvents: summary.activeEvents,
        draftEvents: summary.draftEvents,
        cancelledEvents: summary.cancelledEvents,
        totalCapacity: summary.totalCapacity,
        availableSpots: summary.totalAvailableSpots,
        occupiedSpots,
        occupancyPercentage,
        confirmedReservations: confirmed.count,
        cancelledReservations: cancelled.count,
        totalRevenue: Number(confirmed.revenue.toFixed(2)),
      },
      upcomingEvents,
      reservationsByEvent,
    };
  },

  // Dashboard del administrador (RF-09): números generales de toda la plataforma.
  async getAdminStats() {
    const [usersByRole, eventsByStatus, reservationsByStatus, categoriesCount, reviewsSummary] =
      await Promise.all([
        User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
        Event.aggregate([
          {
            $group: {
              _id: '$status',
              count: { $sum: 1 },
              capacity: { $sum: '$maxCapacity' },
              available: { $sum: '$availableSpots' },
            },
          },
        ]),
        Reservation.aggregate([
          {
            $group: {
              _id: '$status',
              count: { $sum: 1 },
              spots: { $sum: '$quantity' },
              revenue: { $sum: '$totalAmount' },
            },
          },
        ]),
        Category.countDocuments({ isActive: true }),
        Review.aggregate([
          {
            $group: {
              _id: '$isModerated',
              count: { $sum: 1 },
            },
          },
        ]),
      ]);

    // Convierte los resultados agrupados en un objeto fácil de leer para el frontend.
    return {
      users: {
        total: usersByRole.reduce((s, r) => s + r.count, 0),
        byRole: Object.fromEntries(usersByRole.map((r) => [r._id, r.count])),
      },
      events: {
        total: eventsByStatus.reduce((s, e) => s + e.count, 0),
        byStatus: Object.fromEntries(eventsByStatus.map((e) => [e._id, e.count])),
      },
      reservations: {
        total: reservationsByStatus.reduce((s, r) => s + r.count, 0),
        byStatus: Object.fromEntries(
          reservationsByStatus.map((r) => [r._id, { count: r.count, spots: r.spots, revenue: r.revenue }])
        ),
      },
      activeCategories: categoriesCount,
      reviews: {
        visible: reviewsSummary.find((r) => r._id === false)?.count || 0,
        moderated: reviewsSummary.find((r) => r._id === true)?.count || 0,
      },
    };
  },
};

module.exports = dashboardRepository;
