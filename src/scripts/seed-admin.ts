import Joi from 'joi';
import { config } from '../config';
import { connectPostgres, sequelize } from '../config/sequelize';
import { container } from '../container';
import { AppError } from '../utils/app-error';
import { getErrorDetails } from '../utils/error-details';
import logger from '../utils/logger';

async function seedAdmin(): Promise<void> {
  const schema = Joi.object({
    email: Joi.string().trim().email().lowercase().required(),
    password: Joi.string().min(8).max(128).required(),
  }).required();
  const { error, value } = schema.validate({
    email: config.admin.email,
    password: config.admin.password,
  });
  if (error) {
    throw new AppError(400, 'ADMIN_EMAIL and ADMIN_PASSWORD must be valid', {
      details: error.details.map((item) => item.message),
    });
  }

  await connectPostgres();
  if (config.dbSync) {
    await sequelize.sync();
  }

  await container.userService.createAdmin({
    name: 'Library Administrator',
    email: value.email,
    password: value.password,
  });
  logger.info('Admin account created');
}

void seedAdmin()
  .catch((error: unknown) => {
    logger.error('Admin seed failed', getErrorDetails(error));
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await sequelize.close();
    } catch (error: unknown) {
      logger.error('Failed to close PostgreSQL connection', getErrorDetails(error));
      process.exitCode = 1;
    }
  });
