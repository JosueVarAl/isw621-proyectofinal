const crypto = require('crypto');
const QRCode = require('qrcode');
const AppError = require('../utils/AppError');
const { sendReservationConfirmationEmail, sendCancellationEmail } = require('../utils/email');
const eventRepository = require('../repositories/event.repository');
const reservationRepository = require('../repositories/reservation.repository');
const ticketRepository = require('../repositories/ticket.repository');

async function generateDigitalTicket({ reservation, event, user }) {
  const ticketCode = `EVH-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
  const qrPayload = JSON.stringify({
    ticketCode,
    eventId: String(event._id),
    reservationId: String(reservation._id),
    attendeeId: user.id,
  });
  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 260,
  });

  return ticketRepository.create({
    ticketCode,
    reservation: reservation._id,
    event: event._id,
    attendee: user.id,
    qrPayload,
    qrDataUrl,
    status: 'valid',
    isUsed: false,
  });
}

const reservationService = {
  async create({ eventId, quantity = 1 }, user) {
    // 1. Validate event exists and give clear domain error messages
    const existingEvent = await eventRepository.findRawById(eventId);
    if (!existingEvent) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }
    if (existingEvent.status !== 'published') {
      throw new AppError('Event is not open for reservations', 400, 'EVENT_NOT_PUBLISHED');
    }
    if (existingEvent.startDate <= new Date()) {
      throw new AppError('Cannot reserve an event that has already started or ended', 400, 'EVENT_ENDED');
    }

    // 2. Prevent duplicate confirmed booking by same user
    const duplicate = await reservationRepository.findConfirmedByUserAndEvent(user.id, eventId);
    if (duplicate) {
      throw new AppError('You already have an active reservation for this event', 409, 'ALREADY_RESERVED');
    }

    // 3. Atomic concurrency-safe spot decrement in MongoDB (prevents overselling)
    const updatedEvent = await eventRepository.reserveSpotsAtomically(eventId, quantity);
    if (!updatedEvent) {
      throw new AppError(
        'Not enough available spots remaining for this event',
        409,
        'INSUFFICIENT_CAPACITY'
      );
    }

    // 4. Create reservation + digital ticket with rollback compensation if anything fails
    let reservation;
    try {
      reservation = await reservationRepository.create({
        event: updatedEvent._id,
        attendee: user.id,
        quantity,
        unitPrice: updatedEvent.price,
        totalAmount: Number((updatedEvent.price * quantity).toFixed(2)),
        status: 'confirmed',
      });

      const ticket = await generateDigitalTicket({
        reservation,
        event: updatedEvent,
        user,
      });

      sendReservationConfirmationEmail({
        to: user.email,
        name: user.name,
        eventTitle: updatedEvent.title,
        eventDate: updatedEvent.startDate,
        location: updatedEvent.location,
        ticketCode: ticket.ticketCode,
        quantity,
      }).catch((err) => console.error('Confirmation email error:', err.message));

      return { reservation, ticket };
    } catch (err) {
      // Compensate: restore spots atomically if reservation or ticket creation failed
      await eventRepository.releaseSpotsAtomically(eventId, quantity);
      if (reservation) {
        await reservationRepository.cancelAtomically(reservation._id, user.id, 'Rollback on error');
      }
      if (err.code === 11000) {
        throw new AppError('You already have an active reservation for this event', 409, 'ALREADY_RESERVED');
      }
      throw err;
    }
  },

  async listMy(userId, query) {
    const page = Number(query.page || 1);
    const limit = Number(query.limit || 10);
    const { items, total } = await reservationRepository.findByAttendee(userId, { page, limit });
    return {
      items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  },

  async listForEvent(eventId, user, query) {
    const event = await eventRepository.findRawById(eventId);
    if (!event) throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    if (user.role !== 'administrator' && String(event.organizer) !== user.id) {
      throw new AppError('You are not authorized to view reservations for this event', 403, 'FORBIDDEN');
    }

    const page = Number(query.page || 1);
    const limit = Number(query.limit || 20);
    const { items, total } = await reservationRepository.findByEvent(eventId, { page, limit });
    return {
      items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  },

  async cancel(reservationId, user, reason) {
    const existing = await reservationRepository.findById(reservationId);
    if (!existing) throw new AppError('Reservation not found', 404, 'RESERVATION_NOT_FOUND');
    if (String(existing.attendee?._id || existing.attendee) !== user.id) {
      throw new AppError('You can only cancel your own reservations', 403, 'FORBIDDEN');
    }
    if (existing.status !== 'confirmed') {
      throw new AppError('Reservation is already cancelled', 400, 'ALREADY_CANCELLED');
    }
    if (existing.event && new Date(existing.event.startDate) <= new Date()) {
      throw new AppError('Cannot cancel a reservation after the event has started', 400, 'CANCELLATION_CLOSED');
    }

    const cancelled = await reservationRepository.cancelAtomically(reservationId, user.id, reason);
    if (!cancelled) {
      throw new AppError('Reservation could not be cancelled', 409, 'CANCEL_CONFLICT');
    }

    await eventRepository.releaseSpotsAtomically(existing.event._id, cancelled.quantity);
    await ticketRepository.cancelByReservation(cancelled._id);

    sendCancellationEmail({
      to: user.email,
      name: user.name,
      eventTitle: existing.event.title,
      reason: cancelled.cancellationReason,
    }).catch((err) => console.error('Cancellation email error:', err.message));

    return cancelled;
  },
};

module.exports = reservationService;
