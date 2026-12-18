import cors from 'cors';
import express, { Router, type Express } from 'express';
import helmet from 'helmet';
import { config } from './config';
import { errorHandler, notFoundHandler } from './middlewares/error-handler';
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

  app.use(helmet());
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json());
  app.use('/health', healthRouter);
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
