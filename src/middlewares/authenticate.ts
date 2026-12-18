import type { RequestHandler } from 'express';
import { verify } from 'jsonwebtoken';
import type { AuthServiceContract } from '../services/contracts';
import { AppError } from '../utils/app-error';

export function authenticate(
  authService: AuthServiceContract,
  jwtSecret: string,
): RequestHandler {
  return async (req, _res, next): Promise<void> => {
    const authorization = req.get('authorization');
    const match = authorization?.match(/^Bearer\s+(\S+)$/i);
    if (!match) {
      next(new AppError(401, 'Authentication required'));
      return;
    }

    let userId: string;
    try {
      const payload = verify(match[1], jwtSecret);
      if (typeof payload === 'string' || typeof payload.sub !== 'string') {
        throw new Error('JWT subject is missing');
      }
      userId = payload.sub;
    } catch {
      next(new AppError(401, 'Invalid or expired token'));
      return;
    }

    try {
      const user = await authService.getCurrentUser(userId);
      if (!user) {
        next(new AppError(401, 'Invalid or expired token'));
        return;
      }
      req.user = user;
      next();
    } catch (error: unknown) {
      next(error);
    }
  };
}
