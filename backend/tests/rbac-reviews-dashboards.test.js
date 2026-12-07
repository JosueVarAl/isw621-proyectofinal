const request = require('supertest');
const { setupTestDB, clearTestDB, teardownTestDB } = require('./setup');
const { createApp } = require('../src/app');
const User = require('../src/models/User');
const Category = require('../src/models/Category');
const Event = require('../src/models/Event');

let app;

beforeAll(async () => {
  await setupTestDB();
  app = createApp();
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await teardownTestDB();
});

async function registerUser(name, email, role = 'attendee') {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'Password123',
    role: role === 'administrator' ? 'attendee' : role,
  });
  if (role === 'administrator') {
    await User.findByIdAndUpdate(res.body.data.user.id, { role: 'administrator' });
    const login = await request(app).post('/api/auth/login').send({ email, password: 'Password123' });
    return { token: login.body.data.accessToken, user: login.body.data.user };
  }
  return { token: res.body.data.accessToken, user: res.body.data.user };
}

describe('RBAC, Reviews, Moderation & Dashboards (RF-03, RF-07, RF-08, RF-09)', () => {
  test('enforces backend RBAC across administrator, organizer, and attendee roles', async () => {
    const admin = await registerUser('Admin', 'admin@example.com', 'administrator');
    const organizer = await registerUser('Org', 'org@example.com', 'organizer');
    const attendee = await registerUser('Att', 'att@example.com', 'attendee');

    // Attendee cannot access admin or organizer dashboards or create categories
    expect((await request(app).get('/api/dashboard/admin').set('Authorization', `Bearer ${attendee.token}`)).status).toBe(403);
    expect((await request(app).get('/api/dashboard/organizer').set('Authorization', `Bearer ${attendee.token}`)).status).toBe(403);
    expect((await request(app).get('/api/users').set('Authorization', `Bearer ${organizer.token}`)).status).toBe(403);

    // Admin can access users and admin dashboard
    const usersRes = await request(app).get('/api/users').set('Authorization', `Bearer ${admin.token}`);
    expect(usersRes.status).toBe(200);
    expect(usersRes.body.data.length).toBe(3);

    const adminDash = await request(app).get('/api/dashboard/admin').set('Authorization', `Bearer ${admin.token}`);
    expect(adminDash.status).toBe(200);
    expect(adminDash.body.data.users.total).toBe(3);
  });

  test('blocks non-attendees from reviewing, computes average rating, and supports moderation + organizer stats', async () => {
    const admin = await registerUser('Admin2', 'admin2@example.com', 'administrator');
    const organizer = await registerUser('Org2', 'org2@example.com', 'organizer');
    const attendeeWithBooking = await registerUser('Booked User', 'booked@example.com', 'attendee');
    const userWithoutBooking = await registerUser('Stranger', 'stranger@example.com', 'attendee');
    const category = await Category.create({ name: 'Conferences', slug: 'conferences' });

    const futureDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();
    const ev = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${organizer.token}`)
      .send({
        title: 'Cloud Summit CR',
        description: 'Full-day cloud architecture conference with workshops.',
        category: String(category._id),
        location: 'Alajuela, CR',
        startDate: futureDate,
        maxCapacity: 20,
        price: 50,
        status: 'published',
      });
    const eventId = ev.body.data._id;

    // User WITHOUT reservation cannot review -> 403
    const deniedReview = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${userWithoutBooking.token}`)
      .send({ eventId, rating: 5, comment: 'Trying to review without attending' });
    expect(deniedReview.status).toBe(403);
    expect(deniedReview.body.error.code).toBe('RESERVATION_REQUIRED_FOR_REVIEW');

    // User WITH reservation books 2 spots -> can review
    const booking = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${attendeeWithBooking.token}`)
      .send({ eventId, quantity: 2 });
    expect(booking.status).toBe(201);

    // Reseñar antes de que el evento ocurra no se permite
    const earlyReview = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${attendeeWithBooking.token}`)
      .send({ eventId, rating: 4, comment: 'Reviewing before the event happens' });
    expect(earlyReview.status).toBe(400);
    expect(earlyReview.body.error.code).toBe('EVENT_NOT_FINISHED');

    // Simulamos que el evento ya pasó para poder reseñarlo
    const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await Event.updateOne({ _id: eventId }, { startDate: pastDate, endDate: pastDate });

    const reviewRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${attendeeWithBooking.token}`)
      .send({ eventId, rating: 4, comment: 'Great speakers and organization!' });
    expect(reviewRes.status).toBe(201);
    expect(reviewRes.body.data.ratingSummary.averageRating).toBe(4);
    const reviewId = reviewRes.body.data.review._id;

    // Admin moderates (hides) the review -> excluded from average rating
    const modRes = await request(app)
      .patch(`/api/reviews/${reviewId}/moderate`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ isModerated: true, moderationReason: 'Spam test' });
    expect(modRes.status).toBe(200);
    expect(modRes.body.data.ratingSummary.ratingsCount).toBe(0);

    // Organizer dashboard reflects real MongoDB aggregations
    const orgDash = await request(app)
      .get('/api/dashboard/organizer')
      .set('Authorization', `Bearer ${organizer.token}`);
    expect(orgDash.status).toBe(200);
    expect(orgDash.body.data.overview.createdEvents).toBe(1);
    expect(orgDash.body.data.overview.activeEvents).toBe(1);
    expect(orgDash.body.data.overview.confirmedReservations).toBe(1);
    expect(orgDash.body.data.overview.occupiedSpots).toBe(2);
    expect(orgDash.body.data.overview.occupancyPercentage).toBe(10);
    expect(orgDash.body.data.overview.totalRevenue).toBe(100);
  });
});
