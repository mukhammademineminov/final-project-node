import type { ErrorRequestHandler, RequestHandler } from 'express';
import { UniqueConstraintError } from 'sequelize';
import { config } from '../config';
import { AppError } from '../utils/app-error';
import { getErrorDetails } from '../utils/error-details';
import logger from '../utils/logger';
import type { ApiFailure } from '../types/api';

function isMalformedJson(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    error.type === 'entity.parse.failed'
  );
}

function isPayloadTooLarge(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    error.type === 'entity.too.large'
  );
}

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
        : isMalformedJson(error)
          ? new AppError(400, 'Malformed JSON request')
          : isPayloadTooLarge(error)
            ? new AppError(413, 'Request body is too large')
            : new AppError(
                500,
                config.nodeEnv === 'production' || !(error instanceof Error)
                  ? 'Internal server error'
                  : error.message,
              );
  const response: ApiFailure = {
    success: false,
    error: {
      message:
        config.nodeEnv === 'production' && appError.statusCode >= 500
          ? 'Internal server error'
          : appError.message,
      details:
        config.nodeEnv === 'production' && appError.statusCode >= 500
          ? null
          : appError.details,
    },
  };

  logger.error('Request failed', getErrorDetails(error));
  res.status(appError.statusCode).json(response);
};
