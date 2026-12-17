import type { Request, Response } from 'express';
import { Router } from 'express';
import { mongoose } from '../config/mongoose';
import { sequelize } from '../config/sequelize';
import { getErrorDetails } from '../utils/error-details';
import logger from '../utils/logger';

interface DatabaseHealthResponse {
  status: 'ok' | 'error';
  databases: {
    postgres: 'up' | 'down';
    mongo: 'up' | 'down';
  };
}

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

    res.status(healthy ? 200 : 503).json({
      status: healthy ? 'ok' : 'error',
      databases,
    });
  },
);

export default router;
