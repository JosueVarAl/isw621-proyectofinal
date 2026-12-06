const AppError = require('../utils/AppError');
const ticketRepository = require('../repositories/ticket.repository');

const ticketService = {
  listMy(userId) {
    return ticketRepository.findByAttendee(userId);
  },

  async getByCode(ticketCode, user) {
    const ticket = await ticketRepository.findByCode(ticketCode);
    if (!ticket) throw new AppError('Ticket not found', 404, 'TICKET_NOT_FOUND');

    const attendeeId = String(ticket.attendee?._id || ticket.attendee);
    const organizerId = String(ticket.event?.organizer || '');
    const allowed =
      user.role === 'administrator' || attendeeId === user.id || organizerId === user.id;

    if (!allowed) {
      throw new AppError('Not authorized to view this ticket', 403, 'FORBIDDEN');
    }
    return ticket;
  },

  async verifyAndCheckIn(ticketCode, verifier) {
    const existing = await ticketRepository.findByCode(ticketCode);
    if (!existing) {
      throw new AppError('Ticket not found or invalid QR code', 404, 'INVALID_TICKET');
    }

    const organizerId = String(existing.event?.organizer || '');
    if (verifier.role !== 'administrator' && organizerId !== verifier.id) {
      throw new AppError('Only the event organizer or an administrator can validate this ticket', 403, 'FORBIDDEN');
    }

    if (existing.status === 'cancelled') {
      throw new AppError('This ticket has been cancelled', 400, 'TICKET_CANCELLED');
    }
    if (existing.isUsed || existing.status === 'used') {
      throw new AppError('This ticket has already been used', 409, 'TICKET_ALREADY_USED');
    }

    // Atomic single-use update prevents concurrent double check-in
    const checkedIn = await ticketRepository.markUsedAtomically(ticketCode, verifier.id);
    if (!checkedIn) {
      throw new AppError('Ticket was already checked in', 409, 'TICKET_ALREADY_USED');
    }

    return {
      valid: true,
      checkedInAt: checkedIn.usedAt,
      ticket: checkedIn,
    };
  },
};

module.exports = ticketService;
