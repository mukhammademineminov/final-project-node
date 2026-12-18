import request from 'supertest';
import {
  createApiHarness,
  createRegularUser,
  type ApiHarness,
} from '../helpers/api-harness';

describe('authentication and authorization API', () => {
  let harness: ApiHarness;

  beforeEach(async () => {
    harness = await createApiHarness();
  });

  it('registers users, rejects duplicates, logs in, and serves /me', async () => {
    const body = {
      name: 'Regular User',
      email: 'member@example.com',
      password: 'member-password',
      role: 'admin',
    };
    const registration = await request(harness.container.app)
      .post('/api/auth/register')
      .send(body);

    expect(registration.status).toBe(201);
    expect(registration.body.data.role).toBe('user');
    expect(registration.body.data.passwordHash).toBeUndefined();

    const duplicate = await request(harness.container.app)
      .post('/api/auth/register')
      .send(body);
    expect(duplicate.status).toBe(409);

    const login = await request(harness.container.app)
      .post('/api/auth/login')
      .send({ email: body.email, password: body.password });
    expect(login.status).toBe(200);
    expect(login.body.data.token).toEqual(expect.any(String));

    const currentUser = await request(harness.container.app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.data.token}`);
    expect(currentUser.status).toBe(200);
    expect(currentUser.body.data.email).toBe(body.email);
  });

  it('uses the same 401 message for unknown emails and wrong passwords', async () => {
    const unknownEmail = await request(harness.container.app)
      .post('/api/auth/login')
      .send({ email: 'missing@example.com', password: 'wrong-password' });
    const wrongPassword = await request(harness.container.app)
      .post('/api/auth/login')
      .send({
        email: 'admin@example.com',
        password: 'incorrect-admin-password',
      });

    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.body.error.message).toBe('Invalid email or password');
    expect(wrongPassword.body.error.message).toBe(
      unknownEmail.body.error.message,
    );
  });

  it('rejects invalid and missing bearer tokens', async () => {
    const missing = await request(harness.container.app).get('/api/auth/me');
    const invalid = await request(harness.container.app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid-token');

    expect(missing.status).toBe(401);
    expect(invalid.status).toBe(401);
    expect(invalid.body.error.message).toBe('Invalid or expired token');
  });

  it('rejects NoSQL-injection-shaped registration values', async () => {
    const response = await request(harness.container.app)
      .post('/api/auth/register')
      .send({
        name: 'Injection',
        email: { $ne: '' },
        password: 'password-value',
      });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe('Request validation failed');

    const loginInjection = await request(harness.container.app)
      .post('/api/auth/login')
      .send({
        email: { $gt: '' },
        password: 'x',
      });
    expect(loginInjection.status).toBe(400);
    expect(loginInjection.body.error.message).toBe('Request validation failed');
  });

  it('enforces admin access with 401 for anonymous and 403 for regular users', async () => {
    const user = await createRegularUser(harness.container);
    const anonymousList = await request(harness.container.app).get('/api/users');
    const userList = await request(harness.container.app)
      .get('/api/users')
      .set('Authorization', `Bearer ${user.token}`);
    const adminList = await request(harness.container.app)
      .get('/api/users')
      .set('Authorization', `Bearer ${harness.adminToken}`);
    const anonymousWrite = await request(harness.container.app)
      .post('/api/authors')
      .send({ name: 'Anonymous Author' });
    const userWrite = await request(harness.container.app)
      .post('/api/authors')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ name: 'Forbidden Author' });

    expect(anonymousList.status).toBe(401);
    expect(userList.status).toBe(403);
    expect(adminList.status).toBe(200);
    expect(anonymousWrite.status).toBe(401);
    expect(userWrite.status).toBe(403);
  });

  it('returns a health response without connecting to external databases', async () => {
    const healthy = await request(harness.container.app).get('/health');
    expect(healthy.status).toBe(200);
    expect(healthy.body.data.databases).toEqual({
      postgres: 'up',
      mongo: 'up',
    });

    const unhealthyHarness = await createApiHarness(async () => ({
      postgres: 'down',
      mongo: 'up',
    }));
    const unhealthy = await request(unhealthyHarness.container.app).get(
      '/health',
    );
    expect(unhealthy.status).toBe(503);
    expect(unhealthy.body.error.details).toEqual({
      postgres: 'down',
      mongo: 'up',
    });

    const liveness = await request(harness.container.app).get('/health/live');
    expect(liveness.status).toBe(200);
    expect(liveness.body.data.status).toBe('ok');
    expect(liveness.body.data.uptime).toEqual(expect.any(Number));
  });

  it('sets security headers and rejects JSON bodies above the configured limit', async () => {
    const headers = await request(harness.container.app).get('/health/live');
    expect(headers.headers['x-powered-by']).toBeUndefined();
    expect(headers.headers['x-content-type-options']).toBe('nosniff');
    expect(headers.headers['x-request-id']).toEqual(expect.any(String));

    const oversized = await request(harness.container.app)
      .post('/api/auth/login')
      .send({
        email: `${'a'.repeat(102_400)}@example.com`,
        password: 'too-large-password',
      });
    expect(oversized.status).toBe(413);
    expect(oversized.body).toEqual({
      success: false,
      error: {
        message: 'Request body is too large',
        details: null,
      },
    });
  });

  it('applies the stricter login rate limit with the standard 429 response', async () => {
    const attempts = await Promise.all(
      Array.from({ length: 6 }, () =>
        request(harness.container.app)
          .post('/api/auth/login')
          .send({
            email: 'not-found@example.com',
            password: 'wrong-password',
          }),
      ),
    );

    expect(attempts.filter((response) => response.status === 401)).toHaveLength(
      5,
    );
    const limited = attempts.find((response) => response.status === 429);
    expect(limited).toBeDefined();
    expect(limited?.body).toEqual({
      success: false,
      error: { message: 'Too many requests', details: null },
    });
  });

  it('returns 400 for malformed JSON and validation errors and 404 for unknown routes', async () => {
    const malformed = await request(harness.container.app)
      .post('/api/auth/register')
      .set('Content-Type', 'application/json')
      .send('{"name":');
    const invalid = await request(harness.container.app)
      .post('/api/auth/register')
      .send({ name: '', email: 'not-an-email', password: 'short' });
    const missing = await request(harness.container.app).get(
      '/api/no-such-route',
    );

    expect(malformed.status).toBe(400);
    expect(malformed.body.error.message).toBe('Malformed JSON request');
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.message).toBe('Request validation failed');
    expect(missing.status).toBe(404);
    expect(missing.body.error.message).toBe('Route not found');
  });
});
