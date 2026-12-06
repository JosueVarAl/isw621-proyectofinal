const Ticket = require('../models/Ticket');

const ticketRepository = {
  create(data) {
    return Ticket.create(data);
  },

  findByAttendee(attendeeId) {
    return Ticket.find({ attendee: attendeeId })
      .populate('event', 'title startDate location status')
      .populate('reservation', 'quantity totalAmount status createdAt')
      .sort({ createdAt: -1 });
  },

  findByCode(ticketCode) {
    return Ticket.findOne({ ticketCode })
      .populate('event', 'title startDate location status organizer')
      .populate('attendee', 'name email')
      .populate('reservation', 'quantity status createdAt');
  },

  cancelByReservation(reservationId) {
    return Ticket.updateMany(
      { reservation: reservationId, status: 'valid' },
      { $set: { status: 'cancelled' } }
    );
  },

  cancelByEvent(eventId) {
    return Ticket.updateMany(
      { event: eventId, status: 'valid' },
      { $set: { status: 'cancelled' } }
    );
  },

  /**
   * Atomic single-use QR check-in (RF-06): prevents double-scanning or replay.
   */
  markUsedAtomically(ticketCode, verifierId) {
    return Ticket.findOneAndUpdate(
      { ticketCode, status: 'valid', isUsed: false },
      {
        $set: {
          status: 'used',
          isUsed: true,
          usedAt: new Date(),
          verifiedBy: verifierId,
        },
      },
      { new: true }
    )
      .populate('event', 'title startDate location organizer')
      .populate('attendee', 'name email');
  },
};

module.exports = ticketRepository;
