import express, { type RequestHandler } from 'express';
import type { Response } from 'express';
import request from 'supertest';
import { sign } from 'jsonwebtoken';
import Joi from 'joi';
import { config } from '../../src/config';
import { authenticate } from '../../src/middlewares/authenticate';
import { authorize } from '../../src/middlewares/authorize';
import { errorHandler } from '../../src/middlewares/error-handler';
import { validate } from '../../src/middlewares/validate';
import type { AuthServiceContract } from '../../src/services/contracts';
import type { SafeUser } from '../../src/types/user';
import { AppError } from '../../src/utils/app-error';

const user: SafeUser = {
  id: '39a8b817-b95a-4da5-8a27-dc8c42c7e02c',
  name: 'Middleware User',
  email: 'middleware@example.com',
  role: 'user',
};

function createTestApp(...handlers: RequestHandler[]): express.Express {
  const app = express();
  app.use(express.json());
  app.get('/', ...handlers, (_req, res) => {
    res.json({ success: true, data: 'ok' });
  });
  app.use(errorHandler);
  return app;
}

describe('authentication middleware', () => {
  const authService: jest.Mocked<AuthServiceContract> = {
    register: jest.fn(),
    login: jest.fn(),
    getCurrentUser: jest.fn(),
  };
  const secret = 'middleware-unit-test-secret';
  const app = createTestApp(authenticate(authService, secret));

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects missing and malformed bearer tokens', async () => {
    const missing = await request(app).get('/');
    const malformed = await request(app)
      .get('/')
      .set('Authorization', 'Token invalid');
    expect(missing.status).toBe(401);
    expect(malformed.status).toBe(401);
    expect(missing.body.error.message).toBe('Authentication required');
  });

  it('loads the user for a valid token and rejects invalid or stale identities', async () => {
    authService.getCurrentUser.mockResolvedValue(user);
    const token = sign({ role: user.role }, secret, {
      subject: user.id,
      expiresIn: '1h',
    });
    const successApp = createTestApp(authenticate(authService, secret));
    const success = await request(successApp)
      .get('/')
      .set('Authorization', `Bearer ${token}`);
    expect(success.status).toBe(200);
    expect(authService.getCurrentUser).toHaveBeenCalledWith(user.id);

    const invalid = await request(app)
      .get('/')
      .set('Authorization', 'Bearer invalid');
    expect(invalid.status).toBe(401);

    authService.getCurrentUser.mockResolvedValueOnce(null);
    const stale = await request(successApp)
      .get('/')
      .set('Authorization', `Bearer ${token}`);
    expect(stale.status).toBe(401);
    expect(stale.body.error.message).toBe('Invalid or expired token');
  });

  it('passes repository errors to centralized error handling', async () => {
    authService.getCurrentUser.mockRejectedValueOnce(new Error('lookup failed'));
    const token = sign({ role: user.role }, secret, {
      subject: user.id,
      expiresIn: '1h',
    });
    const response = await request(app)
      .get('/')
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(500);
  });
});

describe('authorization middleware', () => {
  const attachUser: RequestHandler = (req, _res, next) => {
    req.user = user;
    next();
  };

  it('allows an authorized role and rejects other and missing users', async () => {
    const allowed = await request(
      createTestApp(attachUser, authorize('user')),
    ).get('/');
    const forbidden = await request(
      createTestApp(attachUser, authorize('admin')),
    ).get('/');
    const missing = await request(createTestApp(authorize('admin'))).get('/');

    expect(allowed.status).toBe(200);
    expect(forbidden.status).toBe(403);
    expect(missing.status).toBe(401);
  });
});

describe('validation middleware', () => {
  it('strips unknown body fields and converts validated values', async () => {
    const app = express();
    app.use(express.json());
    app.post(
      '/',
      validate(
        Joi.object({
          email: Joi.string().email().required(),
          count: Joi.number().integer().required(),
        }),
      ),
      (req, res) => {
        res.json({ body: req.body });
      },
    );
    const response = await request(app)
      .post('/')
      .send({ email: 'valid@example.com', count: '3', extra: 'removed' });
    expect(response.status).toBe(200);
    expect(response.body.body).toEqual({
      email: 'valid@example.com',
      count: 3,
    });
  });

  it('returns structured validation errors', async () => {
    const app = express();
    app.use(express.json());
    app.post(
      '/',
      validate(Joi.object({ value: Joi.string().required() })),
      (_req, res: Response) => res.json({ success: true }),
    );
    app.use(errorHandler);
    const response = await request(app).post('/').send({ extra: true });
    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe('Request validation failed');
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: ['value'] })]),
    );
  });
});

describe('centralized error handler', () => {
  it('serializes application errors and hides unknown errors in production', async () => {
    const applicationError = express();
    applicationError.get('/', (_req, _res, next) => {
      next(new AppError(422, 'Unprocessable', [{ field: 'name' }]));
    });
    applicationError.use(errorHandler);
    const response = await request(applicationError).get('/');
    expect(response.status).toBe(422);
    expect(response.body.error).toEqual({
      message: 'Unprocessable',
      details: [{ field: 'name' }],
    });

    const productionApp = express();
    productionApp.get('/', (_req, _res, next) => {
      next(new Error('private database detail'));
    });
    productionApp.use(errorHandler);
    const previousNodeEnv = config.nodeEnv;
    config.nodeEnv = 'production';
    try {
      const hidden = await request(productionApp).get('/');
      expect(hidden.status).toBe(500);
      expect(hidden.body.error.message).toBe('Internal server error');
      expect(JSON.stringify(hidden.body)).not.toContain('private database detail');
    } finally {
      config.nodeEnv = previousNodeEnv;
    }
  });
});
