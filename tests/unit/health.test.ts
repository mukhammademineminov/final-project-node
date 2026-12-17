import request from 'supertest';
import app from '../../src/app';
import { sequelize } from '../../src/config/sequelize';

jest.mock('../../src/config/mongoose', () => ({
  mongoose: { connection: { readyState: 1 } },
}));
jest.mock('../../src/config/sequelize', () => ({
  sequelize: { authenticate: jest.fn() },
}));

describe('GET /health', () => {
  const authenticate = jest.mocked(sequelize.authenticate);

  beforeEach(() => {
    authenticate.mockResolvedValue(undefined);
  });

  it('returns 200 when both databases are up', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'ok',
      databases: { postgres: 'up', mongo: 'up' },
    });
  });

  it('returns 503 when either database is down', async () => {
    authenticate.mockRejectedValue(new Error('database unavailable'));

    const response = await request(app).get('/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      status: 'error',
      databases: { postgres: 'down', mongo: 'up' },
    });
  });
});
