import cors from 'cors';
import express, { Router, type Express } from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { config } from './config';
import { openApiSpec } from './docs/openapi';
import { errorHandler, notFoundHandler } from './middlewares/error-handler';
import { requestLogger } from './middlewares/request-logger';
import { createRateLimiter } from './middlewares/rate-limit';
import healthRouterDefault from './routes/health';

export function createApp(
  authRouter: Router,
  usersRouter: Router,
  authorsRouter: Router = Router(),
  categoriesRouter: Router = Router(),
  booksRouter: Router = Router(),
  borrowsRouter: Router = Router(),
  activityLogsRouter: Router = Router(),
  healthRouter: Router = healthRouterDefault,
  corsOrigin: string = config.corsOrigin,
): Express {
  const app = express();
  const allowedOrigins = corsOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(helmet());
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.use(
    cors({
      origin(origin, callback) {
        callback(
          null,
          !origin ||
            allowedOrigins.includes(origin) ||
            (config.nodeEnv !== 'production' && allowedOrigins.includes('*')),
        );
      },
    }),
  );
  app.use(requestLogger);
  app.use(express.json({ limit: '100kb' }));
  app.get('/', (_req, res) => {
    res.redirect(302, '/api/docs');
  });
  app.use('/health', healthRouter);
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
  app.use(
    '/api',
    createRateLimiter(config.rateLimit.windowMs, config.rateLimit.max),
  );
  app.use(
    '/api/auth/login',
    createRateLimiter(config.authRateLimit.windowMs, config.authRateLimit.max),
  );
  app.use(
    '/api/auth/register',
    createRateLimiter(config.authRateLimit.windowMs, config.authRateLimit.max),
  );
  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/authors', authorsRouter);
  app.use('/api/categories', categoriesRouter);
  app.use('/api/books', booksRouter);
  app.use('/api/borrows', borrowsRouter);
  app.use('/api/activity-logs', activityLogsRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
