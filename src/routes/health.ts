import type { Request, Response } from 'express';
import { Router } from 'express';
import { mongoose } from '../config/mongoose';
import { sequelize } from '../config/sequelize';
import type { ApiFailure, ApiSuccess } from '../types/api';
import { getErrorDetails } from '../utils/error-details';
import logger from '../utils/logger';

interface DatabaseStatuses {
  postgres: 'up' | 'down';
  mongo: 'up' | 'down';
}

type DatabaseHealthResponse =
  | ApiSuccess<{ status: 'ok'; databases: DatabaseStatuses }>
  | ApiFailure;

const router = Router();

router.get(
  '/',
  async (
    _req: Request,
    res: Response<DatabaseHealthResponse>,
  ): Promise<void> => {
    let postgresUp = false;

    try {
      await sequelize.authenticate();
      postgresUp = true;
    } catch (error: unknown) {
      logger.warn('PostgreSQL health check failed', getErrorDetails(error));
    }

    const databases = {
      postgres: postgresUp ? 'up' : 'down',
      mongo: mongoose.connection.readyState === 1 ? 'up' : 'down',
    } as const;
    const healthy = databases.postgres === 'up' && databases.mongo === 'up';
    if (!healthy) {
      res.status(503).json({
        success: false,
        error: {
          message: 'Database health check failed',
          details: databases,
        },
      });
      return;
    }

    res.json({
      success: true,
      data: { status: 'ok', databases },
    });
  },
);

export default router;
