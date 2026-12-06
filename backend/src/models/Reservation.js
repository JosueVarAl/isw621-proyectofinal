const mongoose = require('mongoose');

const RESERVATION_STATUSES = ['confirmed', 'cancelled'];

const reservationSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    attendee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
      default: 1,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    status: {
      type: String,
      enum: RESERVATION_STATUSES,
      default: 'confirmed',
      index: true,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    cancellationReason: {
      type: String,
      default: null,
    },
    reminderSentAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Prevent duplicate confirmed reservation by the same user for the same event
reservationSchema.index(
  { event: 1, attendee: 1 },
  { unique: true, partialFilterExpression: { status: 'confirmed' } }
);

const Reservation = mongoose.model('Reservation', reservationSchema);
Reservation.STATUSES = RESERVATION_STATUSES;

module.exports = Reservation;
