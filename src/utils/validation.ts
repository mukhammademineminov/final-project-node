import type Joi from 'joi';
import { AppError } from './app-error';

export function assertValid(schema: Joi.Schema, input: unknown): void {
  const { error } = schema.validate(input, {
    abortEarly: false,
    convert: true,
    stripUnknown: true,
  });
  if (error) {
    throw new AppError(
      400,
      'Request validation failed',
      error.details.map((item) => ({
        message: item.message,
        path: item.path.map(String),
      })),
    );
  }
}
