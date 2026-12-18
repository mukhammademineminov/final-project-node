import express from 'express';
import request from 'supertest';
import { errorHandler } from '../../src/middlewares/error-handler';
import { createRateLimiter } from '../../src/middlewares/rate-limit';
import { requestLogger } from '../../src/middlewares/request-logger';
import { config, loadConfig } from '../../src/config';
import logger from '../../src/utils/logger';

function baseEnvironment(
  overrides: NodeJS.ProcessEnv = {},
): NodeJS.ProcessEnv {
  return {
    NODE_ENV: 'test',
    TEST_DATABASE_URL: 'postgres://test:test@localhost/library_test',
    DATABASE_URL: 'postgres://test:test@localhost/library',
    MONGODB_URI: 'mongodb://localhost/library_test',
    JWT_SECRET: 'test-secret',
    ...overrides,
  };
}

describe('security configuration', () => {
  it('requires a strong, non-placeholder production JWT secret', () => {
    expect(() =>
      loadConfig(
        baseEnvironment({
          NODE_ENV: 'production',
          JWT_SECRET: 'short',
          CORS_ORIGIN: 'https://library.example',
        }),
      ),
    ).toThrow('JWT_SECRET must be at least 32 characters');
    expect(() =>
      loadConfig(
        baseEnvironment({
          NODE_ENV: 'production',
          JWT_SECRET: 'replace-with-a-long-random-secret-value',
          CORS_ORIGIN: 'https://library.example',
        }),
      ),
    ).toThrow('JWT_SECRET must be at least 32 characters');
    expect(() =>
      loadConfig(
        baseEnvironment({
          NODE_ENV: 'production',
          JWT_SECRET: 'a-secure-random-secret-that-is-long-enough',
          CORS_ORIGIN: '*',
        }),
      ),
    ).toThrow('CORS_ORIGIN cannot contain * in production');
  });

  it('parses comma-separated CORS policy, proxy trust, limits, and shutdown timeout', () => {
    const loaded = loadConfig(
      baseEnvironment({
        CORS_ORIGIN: 'https://one.example, https://two.example',
        TRUST_PROXY: '2',
        RATE_LIMIT_MAX: '40',
        AUTH_RATE_LIMIT_MAX: '3',
        SHUTDOWN_TIMEOUT_MS: '7000',
      }),
    );
    expect(loaded.corsOrigin).toBe(
      'https://one.example, https://two.example',
    );
    expect(loaded.trustProxy).toBe(2);
    expect(loaded.rateLimit.max).toBe(40);
    expect(loaded.authRateLimit.max).toBe(3);
    expect(loaded.shutdownTimeoutMs).toBe(7000);
    expect(config.shutdownTimeoutMs).toBeGreaterThan(0);
  });
});

describe('rate limiting and parser errors', () => {
  it('returns the standard JSON response after the configured request limit', async () => {
    const app = express();
    app.use(createRateLimiter(60_000, 1));
    app.get('/', (_req, res) => res.json({ success: true, data: 'ok' }));

    expect((await request(app).get('/')).status).toBe(200);
    const limited = await request(app).get('/');
    expect(limited.status).toBe(429);
    expect(limited.body).toEqual({
      success: false,
      error: { message: 'Too many requests', details: null },
    });
  });

  it('maps oversized and malformed JSON parser errors to the standard error format', async () => {
    const app = express();
    app.use(express.json({ limit: '20b' }));
    app.post('/', (_req, res) => res.json({ success: true }));
    app.use(errorHandler);

    const tooLarge = await request(app)
      .post('/')
      .set('Content-Type', 'application/json')
      .send('{"value":"this body is over twenty bytes"}');
    const malformed = await request(app)
      .post('/')
      .set('Content-Type', 'application/json')
      .send('{"value":');

    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body.error.message).toBe('Request body is too large');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.message).toBe('Malformed JSON request');
  });
});

describe('request logging redaction', () => {
  it('returns a request ID and never logs authorization, password, or token values', async () => {
    const info = jest.spyOn(logger, 'info');
    const app = express();
    app.use(express.json());
    app.use(requestLogger);
    app.post('/', (_req, res) => res.json({ success: true }));

    const password = 'do-not-log-this-password';
    const token = 'do-not-log-this-token';
    const response = await request(app)
      .post('/')
      .set('X-Request-Id', 'integration-request-42')
      .set('Authorization', `Bearer ${token}`)
      .send({ password, token });

    expect(response.headers['x-request-id']).toBe('integration-request-42');
    expect(info).toHaveBeenCalledWith(
      'HTTP request completed',
      expect.objectContaining({
        requestId: 'integration-request-42',
        method: 'POST',
        path: '/',
        status: 200,
      }),
    );
    const loggedValues = JSON.stringify(info.mock.calls);
    expect(loggedValues).not.toContain(password);
    expect(loggedValues).not.toContain(token);
    expect(loggedValues).not.toContain('Authorization');
    info.mockRestore();
  });
});
