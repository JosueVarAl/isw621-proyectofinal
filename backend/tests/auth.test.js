const request = require('supertest');
const { setupTestDB, clearTestDB, teardownTestDB } = require('./setup');
const { createApp } = require('../src/app');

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

describe('Auth & Security (RF-01, RF-02)', () => {
  const validUser = {
    name: 'Ana Perez',
    email: 'ana@example.com',
    password: 'Password123',
    role: 'attendee',
  };

  test('GET /health returns 200 ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('registers user, verifies email, logs in, refreshes token, and logs out', async () => {
    // 1. Register
    const reg = await request(app).post('/api/auth/register').send(validUser);
    expect(reg.status).toBe(201);
    expect(reg.body.success).toBe(true);
    expect(reg.body.data.accessToken).toBeDefined();
    expect(reg.body.data.refreshToken).toBeDefined();
    expect(reg.body.data.user.passwordHash).toBeUndefined();
    expect(reg.body.data.user.emailVerified).toBe(false);

    // 2. Verify email
    const verify = await request(app)
      .post('/api/auth/verify-email')
      .send({ token: reg.body.data.verificationToken });
    expect(verify.status).toBe(200);
    expect(verify.body.data.emailVerified).toBe(true);

    // 3. Profile with access token
    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.data.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe(validUser.email);

    // 4. Refresh rotates session token
    const ref = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: reg.body.data.refreshToken });
    expect(ref.status).toBe(200);
    expect(ref.body.data.refreshToken).not.toBe(reg.body.data.refreshToken);

    // Reusing old rotated refresh token fails
    const replay = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: reg.body.data.refreshToken });
    expect(replay.status).toBe(401);

    // 5. Logout invalidates active refresh token
    const out = await request(app)
      .post('/api/auth/logout')
      .send({ refreshToken: ref.body.data.refreshToken });
    expect(out.status).toBe(200);

    const afterLogout = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: ref.body.data.refreshToken });
    expect(afterLogout.status).toBe(401);
  });

  test('allows multiple email/password users (no googleId unique-index collision)', async () => {
    const first = await request(app).post('/api/auth/register').send(validUser);
    expect(first.status).toBe(201);
    const second = await request(app)
      .post('/api/auth/register')
      .send({ ...validUser, name: 'Second User', email: 'second@example.com' });
    expect(second.status).toBe(201);
  });

  test('rejects weak passwords and invalid emails via Zod validation middleware', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('completes full password recovery & single-use token invalidation (RF-02)', async () => {
    await request(app).post('/api/auth/register').send(validUser);

    const forgot = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: validUser.email });
    expect(forgot.status).toBe(200);
    const resetToken = forgot.body.data.resetToken;
    expect(resetToken).toBeDefined();

    // Reset password
    const reset = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: resetToken, newPassword: 'NewPassword456' });
    expect(reset.status).toBe(200);

    // Token cannot be reused
    const reuse = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: resetToken, newPassword: 'AnotherPassword789' });
    expect(reuse.status).toBe(400);

    // Old password fails, new password works
    const oldLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: validUser.email, password: validUser.password });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: validUser.email, password: 'NewPassword456' });
    expect(newLogin.status).toBe(200);
  });
});
