const { z } = require('zod');

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const createEventSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(4000),
  category: z.string().regex(objectIdRegex, 'Invalid category ID'),
  location: z.string().trim().min(2).max(250),
  startDate: z.string().datetime({ message: 'startDate must be a valid ISO-8601 datetime' }),
  endDate: z.string().datetime().optional().nullable(),
  maxCapacity: z.coerce.number().int().min(1).max(100000),
  price: z.coerce.number().min(0).default(0),
  status: z.enum(['draft', 'published']).optional().default('draft'),
  imageUrl: z.string().url().optional().nullable(),
});

const updateEventSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().min(10).max(4000).optional(),
  category: z.string().regex(objectIdRegex, 'Invalid category ID').optional(),
  location: z.string().trim().min(2).max(250).optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional().nullable(),
  maxCapacity: z.coerce.number().int().min(1).max(100000).optional(),
  price: z.coerce.number().min(0).optional(),
  imageUrl: z.string().url().optional().nullable(),
});

const imageUploadSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  fileName: z.string().trim().min(1).max(150).optional().default('cover.jpg'),
});

const listEventsQuerySchema = z.object({
  search: z.string().trim().optional(),
  category: z.string().regex(objectIdRegex).optional(),
  location: z.string().trim().optional(),
  status: z.enum(['draft', 'published', 'cancelled', 'completed']).optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  isFree: z.enum(['true', 'false']).optional(),
  organizer: z.string().regex(objectIdRegex).optional(),
  sortBy: z.enum(['startDate', 'price', 'createdAt', 'averageRating']).optional().default('startDate'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('asc'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(12),
});

module.exports = {
  createEventSchema,
  updateEventSchema,
  imageUploadSchema,
  listEventsQuerySchema,
};
