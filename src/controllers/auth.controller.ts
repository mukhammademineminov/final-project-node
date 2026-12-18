import type { RequestHandler } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import type { AuthServiceContract } from '../services/contracts';
import type { ApiSuccess } from '../types/api';
import type { LoginInput, RegisterInput, SafeUser } from '../types/user';
import { AppError } from '../utils/app-error';

type RegisterRequestBody = RegisterInput & { role?: unknown };
type LoginResponse = { token: string; user: SafeUser };

export class AuthController {
  constructor(private readonly authService: AuthServiceContract) {}

  readonly register: RequestHandler<
    ParamsDictionary,
    ApiSuccess<SafeUser>,
    RegisterRequestBody
  > = async (req, res, next): Promise<void> => {
    try {
      const user = await this.authService.register({
        name: req.body.name,
        email: req.body.email,
        password: req.body.password,
      });
      res.status(201).json({ success: true, data: user });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly login: RequestHandler<
    ParamsDictionary,
    ApiSuccess<LoginResponse>,
    LoginInput
  > = async (req, res, next): Promise<void> => {
    try {
      const result = await this.authService.login(req.body);
      res.json({ success: true, data: result });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly me: RequestHandler<
    ParamsDictionary,
    ApiSuccess<SafeUser>
  > = (req, res, next): void => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required'));
      return;
    }
    res.json({ success: true, data: req.user });
  };
}
