const { getConfig } = require('./env');

function buildOpenApiSpec() {
  const { urls } = getConfig();
  return {
    openapi: '3.0.3',
    info: {
      title: 'EventHub REST API',
      version: '1.0.0',
      description:
        'Full-Stack Event Management & Reservation Platform API (ISW-621 Final Project). Includes JWT + Google OAuth 2.0 auth, RBAC, atomic MongoDB reservations, QR tickets, S3 presigned uploads, dashboards, and IAM-authenticated AWS Lambda report generation.',
    },
    servers: [
      { url: `${urls.backend}/api`, description: 'Active Server' },
      { url: 'http://localhost:3000/api', description: 'Local Development' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    tags: [
      { name: 'Auth', description: 'Registration, Login, Google OAuth 2.0, Sessions, Email Verification, Password Reset (RF-01, RF-02)' },
      { name: 'Users', description: 'User & Role Management (RF-03)' },
      { name: 'Categories', description: 'Event Category Management (RF-03, RF-09)' },
      { name: 'Events', description: 'Event CRUD, Search, Filters & S3 Image Upload (RF-04, RC-03)' },
      { name: 'Reservations', description: 'Concurrency-safe Atomic Event Reservations (RF-05)' },
      { name: 'Tickets', description: 'Digital Tickets & QR Code Verification (RF-06)' },
      { name: 'Reviews', description: 'Comments, Ratings & Admin Moderation (RF-07)' },
      { name: 'Dashboards', description: 'Organizer & Administrator Analytics (RF-08, RF-09)' },
      { name: 'Reports', description: 'Serverless PDF/CSV Report Generation via API Gateway + Lambda + S3 (RC-01, RC-02, RC-03)' },
    ],
    paths: {
      '/auth/register': { post: { tags: ['Auth'], summary: 'Register user with email & password' } },
      '/auth/verify-email': { post: { tags: ['Auth'], summary: 'Verify email using token' } },
      '/auth/login': { post: { tags: ['Auth'], summary: 'Login and obtain access + refresh tokens' } },
      '/auth/refresh': { post: { tags: ['Auth'], summary: 'Rotate refresh token and issue new access token' } },
      '/auth/logout': { post: { tags: ['Auth'], summary: 'Invalidate active refresh session' } },
      '/auth/me': { get: { tags: ['Auth'], security: [{ bearerAuth: [] }], summary: 'Get authenticated user profile' } },
      '/auth/google': { get: { tags: ['Auth'], summary: 'Redirect to Google OAuth 2.0 consent screen' } },
      '/auth/google/callback': { get: { tags: ['Auth'], summary: 'Handle Google OAuth 2.0 callback' } },
      '/auth/forgot-password': { post: { tags: ['Auth'], summary: 'Send single-use password reset email via Resend' } },
      '/auth/reset-password': { post: { tags: ['Auth'], summary: 'Validate token and set new password' } },
      '/categories': {
        get: { tags: ['Categories'], summary: 'List active categories' },
        post: { tags: ['Categories'], security: [{ bearerAuth: [] }], summary: 'Create category (Administrator)' },
      },
      '/events': {
        get: { tags: ['Events'], summary: 'Search, filter, sort, and paginate events' },
        post: { tags: ['Events'], security: [{ bearerAuth: [] }], summary: 'Create event (Organizer / Administrator)' },
      },
      '/events/{id}': {
        get: { tags: ['Events'], summary: 'Get event details' },
        patch: { tags: ['Events'], security: [{ bearerAuth: [] }], summary: 'Update event (Owner / Administrator)' },
      },
      '/events/{id}/publish': { patch: { tags: ['Events'], security: [{ bearerAuth: [] }], summary: 'Publish event' } },
      '/events/{id}/cancel': { patch: { tags: ['Events'], security: [{ bearerAuth: [] }], summary: 'Cancel event' } },
      '/events/{id}/image-upload-url': { post: { tags: ['Events'], security: [{ bearerAuth: [] }], summary: 'Get S3 presigned PUT URL for event image' } },
      '/reservations': { post: { tags: ['Reservations'], security: [{ bearerAuth: [] }], summary: 'Book event spots atomically (concurrency-safe)' } },
      '/reservations/my': { get: { tags: ['Reservations'], security: [{ bearerAuth: [] }], summary: 'List attendee reservation history' } },
      '/reservations/event/{eventId}': { get: { tags: ['Reservations'], security: [{ bearerAuth: [] }], summary: 'List reservations for an event (Organizer / Admin)' } },
      '/reservations/{id}/cancel': { patch: { tags: ['Reservations'], security: [{ bearerAuth: [] }], summary: 'Cancel reservation and restore capacity atomically' } },
      '/tickets/my': { get: { tags: ['Tickets'], security: [{ bearerAuth: [] }], summary: 'List attendee digital tickets with QR codes' } },
      '/tickets/{ticketCode}': { get: { tags: ['Tickets'], security: [{ bearerAuth: [] }], summary: 'Get single digital ticket' } },
      '/tickets/verify': { post: { tags: ['Tickets'], security: [{ bearerAuth: [] }], summary: 'Verify & check in QR ticket once (Organizer / Admin)' } },
      '/reviews': { post: { tags: ['Reviews'], security: [{ bearerAuth: [] }], summary: 'Create review/rating (attendees with reservation only)' } },
      '/reviews/event/{eventId}': { get: { tags: ['Reviews'], summary: 'List event reviews and average rating' } },
      '/reviews/{id}': {
        patch: { tags: ['Reviews'], security: [{ bearerAuth: [] }], summary: 'Edit own review' },
        delete: { tags: ['Reviews'], security: [{ bearerAuth: [] }], summary: 'Delete own review' },
      },
      '/reviews/{id}/moderate': { patch: { tags: ['Reviews'], security: [{ bearerAuth: [] }], summary: 'Moderate review (Administrator)' } },
      '/users': { get: { tags: ['Users'], security: [{ bearerAuth: [] }], summary: 'List users (Administrator)' } },
      '/users/{id}/role': { patch: { tags: ['Users'], security: [{ bearerAuth: [] }], summary: 'Update user role (Administrator)' } },
      '/users/{id}/status': { patch: { tags: ['Users'], security: [{ bearerAuth: [] }], summary: 'Activate/deactivate user (Administrator)' } },
      '/dashboard/organizer': { get: { tags: ['Dashboards'], security: [{ bearerAuth: [] }], summary: 'Organizer real-time MongoDB analytics' } },
      '/dashboard/admin': { get: { tags: ['Dashboards'], security: [{ bearerAuth: [] }], summary: 'Administrator platform-wide analytics' } },
      '/reports/events/{eventId}': { post: { tags: ['Reports'], security: [{ bearerAuth: [] }], summary: 'Invoke standalone AWS Lambda via API Gateway (SigV4) to generate PDF/CSV report' } },
      '/reports': { get: { tags: ['Reports'], security: [{ bearerAuth: [] }], summary: 'List generated & scheduled reports with S3 presigned download URLs' } },
    },
  };
}

module.exports = { buildOpenApiSpec };
