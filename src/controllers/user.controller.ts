import type { RequestHandler } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import type { ParsedQs } from 'qs';
import type { UserServiceContract } from '../services/contracts';
import type { ApiSuccess } from '../types/api';
import type { PaginatedResult } from '../types/pagination';
import type { SafeUser } from '../types/user';
import { AppError } from '../utils/app-error';

function queryInteger(value: unknown, fallback: number): number {
  if (typeof value !== 'string') {
    return fallback;
  }
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export class UserController {
  constructor(private readonly userService: UserServiceContract) {}

  readonly list: RequestHandler<
    ParamsDictionary,
    ApiSuccess<PaginatedResult<SafeUser>>,
    unknown,
    ParsedQs
  > = async (req, res, next): Promise<void> => {
    try {
      if (!req.user) {
        throw new AppError(401, 'Authentication required');
      }
      const result = await this.userService.listUsers({
        page: queryInteger(req.query.page, 1),
        limit: Math.min(queryInteger(req.query.limit, 20), 100),
      });
      res.json({ success: true, data: result });
    } catch (error: unknown) {
      next(error);
    }
  };
}
