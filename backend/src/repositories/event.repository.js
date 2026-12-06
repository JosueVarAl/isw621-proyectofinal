const Event = require('../models/Event');

const eventRepository = {
  create(data) {
    return Event.create(data);
  },

  findById(id) {
    return Event.findById(id)
      .populate('category', 'name slug')
      .populate('organizer', 'name email');
  },

  findRawById(id) {
    return Event.findById(id);
  },

  async findPaginated(filter, { sort, page, limit }) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Event.find(filter)
        .populate('category', 'name slug')
        .populate('organizer', 'name email')
        .sort(sort)
        .skip(skip)
        .limit(limit),
      Event.countDocuments(filter),
    ]);
    return { items, total };
  },

  /**
   * Concurrency-safe atomic spot reservation (RF-05).
   * MongoDB evaluates the filter and applies $inc atomically on a single document,
   * making overselling impossible even under simultaneous concurrent bookings.
   */
  reserveSpotsAtomically(eventId, quantity) {
    return Event.findOneAndUpdate(
      {
        _id: eventId,
        status: 'published',
        startDate: { $gt: new Date() },
        availableSpots: { $gte: quantity },
      },
      { $inc: { availableSpots: -quantity } },
      { new: true }
    );
  },

  releaseSpotsAtomically(eventId, quantity) {
    return Event.findByIdAndUpdate(
      eventId,
      { $inc: { availableSpots: quantity } },
      { new: true }
    );
  },
};

module.exports = eventRepository;
