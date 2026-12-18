import type { RequestHandler } from 'express';
import type { UserRole } from '../types/user';
import { AppError } from '../utils/app-error';

export function authorize(...roles: UserRole[]): RequestHandler {
  return (req, _res, next): void => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new AppError(403, 'Forbidden'));
      return;
    }
    next();
  };
}
