const crypto = require('crypto');
const AppError = require('../utils/AppError');
const { createPresignedUploadUrl, createPresignedDownloadUrl } = require('../config/s3');
const { sendCancellationEmail } = require('../utils/email');
const categoryRepository = require('../repositories/category.repository');
const eventRepository = require('../repositories/event.repository');
const reservationRepository = require('../repositories/reservation.repository');
const ticketRepository = require('../repositories/ticket.repository');
const Reservation = require('../models/Reservation');

function assertEventOwnerOrAdmin(event, user) {
  const ownerId = String(event.organizer?._id || event.organizer);
  if (user.role !== 'administrator' && ownerId !== user.id) {
    throw new AppError('You are not authorized to manage this event', 403, 'FORBIDDEN');
  }
}

async function attachSignedImageUrl(eventDoc) {
  if (!eventDoc) return null;
  const obj = typeof eventDoc.toObject === 'function' ? eventDoc.toObject() : { ...eventDoc };
  if (obj.imageKey && process.env.S3_ASSETS_BUCKET && process.env.NODE_ENV !== 'test') {
    try {
      obj.imageUrl = await createPresignedDownloadUrl(obj.imageKey, 3600);
    } catch {
      // Preserve stored imageUrl if presigning fails locally
    }
  }
  return obj;
}

const eventService = {
  async list(query) {
    const filter = {};
    if (query.status) {
      filter.status = query.status;
    } else if (!query.organizer) {
      filter.status = 'published';
    }

    if (query.category) filter.category = query.category;
    if (query.organizer) filter.organizer = query.organizer;
    if (query.location) filter.location = { $regex: query.location, $options: 'i' };
    if (query.isFree === 'true') filter.price = 0;
    if (query.isFree === 'false') filter.price = { $gt: 0 };

    if (query.dateFrom || query.dateTo) {
      filter.startDate = {};
      if (query.dateFrom) filter.startDate.$gte = new Date(query.dateFrom);
      if (query.dateTo) filter.startDate.$lte = new Date(query.dateTo);
    }

    if (query.search) {
      filter.$or = [
        { title: { $regex: query.search, $options: 'i' } },
        { description: { $regex: query.search, $options: 'i' } },
        { location: { $regex: query.search, $options: 'i' } },
      ];
    }

    const sortDir = query.sortOrder === 'desc' ? -1 : 1;
    const sort = { [query.sortBy || 'startDate']: sortDir };
    const page = Number(query.page || 1);
    const limit = Number(query.limit || 12);

    const { items, total } = await eventRepository.findPaginated(filter, { sort, page, limit });
    const enriched = await Promise.all(items.map(attachSignedImageUrl));

    return {
      items: enriched,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  },

  async getById(id) {
    const event = await eventRepository.findById(id);
    if (!event) throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    return attachSignedImageUrl(event);
  },

  async create(payload, user) {
    const cat = await categoryRepository.findById(payload.category);
    if (!cat || !cat.isActive) {
      throw new AppError('Selected category does not exist or is inactive', 400, 'INVALID_CATEGORY');
    }

    const startDate = new Date(payload.startDate);
    if (startDate <= new Date()) {
      throw new AppError('Event startDate must be in the future', 400, 'INVALID_DATE');
    }

    const created = await eventRepository.create({
      ...payload,
      startDate,
      endDate: payload.endDate ? new Date(payload.endDate) : null,
      organizer: user.id,
      availableSpots: payload.maxCapacity,
    });
    return eventRepository.findById(created._id);
  },

  async update(id, payload, user) {
    const event = await eventRepository.findRawById(id);
    if (!event) throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    assertEventOwnerOrAdmin(event, user);

    if (event.status === 'cancelled') {
      throw new AppError('Cancelled events cannot be edited', 400, 'EVENT_CANCELLED');
    }

    if (payload.maxCapacity !== undefined) {
      const reservedCount = event.maxCapacity - event.availableSpots;
      if (payload.maxCapacity < reservedCount) {
        throw new AppError(
          `maxCapacity cannot be less than already reserved spots (${reservedCount})`,
          400,
          'CAPACITY_TOO_LOW'
        );
      }
      event.availableSpots = payload.maxCapacity - reservedCount;
      event.maxCapacity = payload.maxCapacity;
    }

    const updatable = ['title', 'description', 'category', 'location', 'price', 'imageUrl'];
    for (const field of updatable) {
      if (payload[field] !== undefined) event[field] = payload[field];
    }
    if (payload.startDate) event.startDate = new Date(payload.startDate);
    if (payload.endDate !== undefined) event.endDate = payload.endDate ? new Date(payload.endDate) : null;

    await event.save();
    return eventRepository.findById(event._id);
  },

  async publish(id, user) {
    const event = await eventRepository.findRawById(id);
    if (!event) throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    assertEventOwnerOrAdmin(event, user);
    if (event.status === 'cancelled') {
      throw new AppError('Cannot publish a cancelled event', 400, 'EVENT_CANCELLED');
    }
    event.status = 'published';
    await event.save();
    return eventRepository.findById(event._id);
  },

  async cancel(id, user) {
    const event = await eventRepository.findRawById(id);
    if (!event) throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    assertEventOwnerOrAdmin(event, user);

    event.status = 'cancelled';
    await event.save();

    const activeReservations = await Reservation.find({ event: event._id, status: 'confirmed' }).populate(
      'attendee',
      'name email'
    );

    await reservationRepository.cancelAllForEvent(event._id, 'Event cancelled by organizer');
    await ticketRepository.cancelByEvent(event._id);

    for (const r of activeReservations) {
      if (r.attendee?.email) {
        sendCancellationEmail({
          to: r.attendee.email,
          name: r.attendee.name,
          eventTitle: event.title,
          reason: 'This event was cancelled by the organizer.',
        }).catch(() => {});
      }
    }

    return eventRepository.findById(event._id);
  },

  async requestImageUploadUrl(id, { contentType, fileName }, user) {
    const event = await eventRepository.findRawById(id);
    if (!event) throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    assertEventOwnerOrAdmin(event, user);

    const ext = (fileName.split('.').pop() || 'jpg').replace(/[^a-z0-9]/gi, '').toLowerCase();
    const key = `events/${event._id}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const presigned = await createPresignedUploadUrl(key, contentType, 300);

    event.imageKey = key;
    await event.save();

    return presigned;
  },
};

module.exports = eventService;
