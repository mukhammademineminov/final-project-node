import request from 'supertest';
import { Router } from 'express';
import { createApp } from '../../src/app';
import { sequelize } from '../../src/config/sequelize';

jest.mock('../../src/config/mongoose', () => ({
  mongoose: { connection: { readyState: 1 } },
}));
jest.mock('../../src/config/sequelize', () => ({
  sequelize: { authenticate: jest.fn() },
}));

describe('GET /health', () => {
  const app = createApp(Router(), Router());
  const authenticate = jest.mocked(sequelize.authenticate);

  beforeEach(() => {
    authenticate.mockResolvedValue(undefined);
  });

  it('redirects the root path to the API documentation', async () => {
    const response = await request(app).get('/');

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('/api/docs');
  });

  it('returns 200 when both databases are up', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: {
        status: 'ok',
        databases: { postgres: 'up', mongo: 'up' },
      },
    });
  });

  it('returns 503 when either database is down', async () => {
    authenticate.mockRejectedValue(new Error('database unavailable'));

    const response = await request(app).get('/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      success: false,
      error: {
        message: 'Database health check failed',
        details: { postgres: 'down', mongo: 'up' },
      },
    });
  });
});
