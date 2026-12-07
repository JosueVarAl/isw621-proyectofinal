const mongoose = require('mongoose');

// Una reseña: quién la escribió, de qué evento, la nota (1 a 5) y el comentario.
// Los campos de moderación sirven para que el admin la oculte sin borrarla.
const reviewSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    comment: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 1500,
    },
    isModerated: {
      type: Boolean,
      default: false,
      index: true,
    },
    moderationReason: {
      type: String,
      default: null,
    },
    moderatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

// Cada usuario puede dejar solo una reseña por evento.
reviewSchema.index({ event: 1, author: 1 }, { unique: true });

module.exports = mongoose.model('Review', reviewSchema);
