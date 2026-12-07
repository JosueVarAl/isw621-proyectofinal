const Reservation = require('../models/Reservation');

const reservationRepository = {
  create(data) {
    return Reservation.create(data);
  },

  findById(id) {
    return Reservation.findById(id)
      .populate('event', 'title startDate location status organizer price')
      .populate('attendee', 'name email');
  },

  findConfirmedByUserAndEvent(userId, eventId) {
    return Reservation.findOne({ attendee: userId, event: eventId, status: 'confirmed' });
  },

  async findByAttendee(attendeeId, { page = 1, limit = 10 }) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Reservation.find({ attendee: attendeeId })
        .populate('event', 'title startDate location status price imageKey imageUrl')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Reservation.countDocuments({ attendee: attendeeId }),
    ]);
    return { items, total };
  },

  async findByEvent(eventId, { page = 1, limit = 20 }) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Reservation.find({ event: eventId })
        .populate('attendee', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Reservation.countDocuments({ event: eventId }),
    ]);
    return { items, total };
  },

  cancelAtomically(reservationId, attendeeId, reason) {
    return Reservation.findOneAndUpdate(
      { _id: reservationId, attendee: attendeeId, status: 'confirmed' },
      {
        $set: {
          status: 'cancelled',
          cancelledAt: new Date(),
          cancellationReason: reason || 'Cancelled by attendee',
        },
      },
      { new: true }
    );
  },

  cancelAllForEvent(eventId, reason) {
    return Reservation.updateMany(
      { event: eventId, status: 'confirmed' },
      {
        $set: {
          status: 'cancelled',
          cancelledAt: new Date(),
          cancellationReason: reason || 'Event cancelled by organizer',
        },
      }
    );
  },
};

module.exports = reservationRepository;
