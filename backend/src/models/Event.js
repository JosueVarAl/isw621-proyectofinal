const mongoose = require('mongoose');

const EVENT_STATUSES = ['draft', 'published', 'cancelled', 'completed'];

const eventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 160,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 4000,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true,
    },
    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    imageKey: {
      type: String,
      default: null,
    },
    imageUrl: {
      type: String,
      default: null,
    },
    location: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250,
      index: true,
    },
    startDate: {
      type: Date,
      required: true,
      index: true,
    },
    endDate: {
      type: Date,
      default: null,
    },
    maxCapacity: {
      type: Number,
      required: true,
      min: 1,
      max: 100000,
    },
    availableSpots: {
      type: Number,
      required: true,
      min: 0,
    },
    price: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: EVENT_STATUSES,
      default: 'draft',
      index: true,
    },
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    ratingsCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

eventSchema.index({ title: 'text', description: 'text', location: 'text' });
eventSchema.index({ status: 1, startDate: 1, category: 1 });

const Event = mongoose.model('Event', eventSchema);
Event.STATUSES = EVENT_STATUSES;

module.exports = Event;
