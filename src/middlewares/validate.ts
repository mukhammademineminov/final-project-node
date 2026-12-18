import type { RequestHandler } from 'express';
import Joi from 'joi';
import { AppError } from '../utils/app-error';

export type ValidationTarget = 'body' | 'query' | 'params';

export function validate(
  schema: Joi.Schema<unknown>,
  target: ValidationTarget = 'body',
): RequestHandler {
  return (req, _res, next): void => {
    const { error, value } = schema.validate(req[target], {
      abortEarly: false,
      convert: true,
      stripUnknown: true,
    });

    if (error) {
      const details = error.details.map((item) => ({
        message: item.message,
        path: item.path.map(String),
      }));
      next(new AppError(400, 'Request validation failed', details));
      return;
    }

    Object.defineProperty(req, target, {
      configurable: true,
      enumerable: true,
      writable: true,
      value,
    });
    next();
  };
}
