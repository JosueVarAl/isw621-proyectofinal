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

async function registerAndToken(name, email, role = 'attendee') {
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

describe('Events, Concurrency-Safe Reservations & QR Tickets (RF-04, RF-05, RF-06)', () => {
  test('prevents overselling when 10 users concurrently reserve the LAST available spot', async () => {
    const organizer = await registerAndToken('Org One', 'org@example.com', 'organizer');
    const category = await Category.create({ name: 'Tech', slug: 'tech' });

    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${organizer.token}`)
      .send({
        title: 'Exclusive Workshop',
        description: 'Only a single spot available for concurrency verification.',
        category: String(category._id),
        location: 'San Jose, CR',
        startDate: futureDate,
        maxCapacity: 1,
        price: 25,
        status: 'published',
      });
    expect(createRes.status).toBe(201);
    const eventId = createRes.body.data._id;

    // Create 10 attendees
    const attendees = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        registerAndToken(`Attendee ${i}`, `att${i}@example.com`, 'attendee')
      )
    );

    // Fire all 10 reservations simultaneously
    const responses = await Promise.all(
      attendees.map((att) =>
        request(app)
          .post('/api/reservations')
          .set('Authorization', `Bearer ${att.token}`)
          .send({ eventId, quantity: 1 })
      )
    );

    const succeeded = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(succeeded.length).toBe(1);
    expect(conflicts.length).toBe(9);

    const refreshedEvent = await Event.findById(eventId);
    expect(refreshedEvent.availableSpots).toBe(0);
  });

  test('generates QR ticket, prevents double check-in, and restores spots on cancellation', async () => {
    const organizer = await registerAndToken('Org Two', 'org2@example.com', 'organizer');
    const attendee1 = await registerAndToken('User One', 'u1@example.com', 'attendee');
    const attendee2 = await registerAndToken('User Two', 'u2@example.com', 'attendee');
    const category = await Category.create({ name: 'Music', slug: 'music' });

    const futureDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
    const evRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${organizer.token}`)
      .send({
        title: 'Live Concert',
        description: 'A great live music event with digital QR tickets.',
        category: String(category._id),
        location: 'Heredia, CR',
        startDate: futureDate,
        maxCapacity: 5,
        price: 0,
        status: 'published',
      });
    const eventId = evRes.body.data._id;

    // Attendee 1 books 2 spots -> ticket generated with QR
    const book1 = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${attendee1.token}`)
      .send({ eventId, quantity: 2 });
    expect(book1.status).toBe(201);
    const ticketCode = book1.body.data.ticket.ticketCode;
    expect(book1.body.data.ticket.qrDataUrl).toMatch(/^data:image\/png;base64,/);

    // Organizer verifies ticket once -> 200
    const check1 = await request(app)
      .post('/api/tickets/verify')
      .set('Authorization', `Bearer ${organizer.token}`)
      .send({ ticketCode });
    expect(check1.status).toBe(200);
    expect(check1.body.data.valid).toBe(true);

    // Reusing same QR ticket -> 409
    const check2 = await request(app)
      .post('/api/tickets/verify')
      .set('Authorization', `Bearer ${organizer.token}`)
      .send({ ticketCode });
    expect(check2.status).toBe(409);
    expect(check2.body.error.code).toBe('TICKET_ALREADY_USED');

    // Attendee 2 books 1 spot then cancels -> availableSpots restored
    const book2 = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${attendee2.token}`)
      .send({ eventId, quantity: 1 });
    expect(book2.status).toBe(201);
    const resId2 = book2.body.data.reservation._id;

    const cancel2 = await request(app)
      .patch(`/api/reservations/${resId2}/cancel`)
      .set('Authorization', `Bearer ${attendee2.token}`)
      .send({ reason: 'Cannot attend' });
    expect(cancel2.status).toBe(200);

    const updatedEvent = await Event.findById(eventId);
    expect(updatedEvent.availableSpots).toBe(3); // 5 - 2 = 3
  });
});
