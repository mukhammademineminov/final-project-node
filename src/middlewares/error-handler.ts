import type { ErrorRequestHandler, RequestHandler } from 'express';
import { UniqueConstraintError } from 'sequelize';
import { config } from '../config';
import { AppError } from '../utils/app-error';
import { getErrorDetails } from '../utils/error-details';
import logger from '../utils/logger';
import type { ApiFailure } from '../types/api';

export const notFoundHandler: RequestHandler = (_req, _res, next): void => {
  next(new AppError(404, 'Route not found'));
};

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _req,
  res,
  _next,
): void => {
  const appError =
    error instanceof UniqueConstraintError
      ? new AppError(409, 'A record with these details already exists')
      : error instanceof AppError
        ? error
        : new AppError(
            500,
            config.nodeEnv === 'production' || !(error instanceof Error)
              ? 'Internal server error'
              : error.message,
          );
  const response: ApiFailure = {
    success: false,
    error: {
      message: appError.message,
      details: appError.details,
    },
  };

  logger.error('Request failed', getErrorDetails(error));
  res.status(appError.statusCode).json(response);
};
