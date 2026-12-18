import { Router } from 'express';
import { UserController } from '../controllers/user.controller';
import { authenticate } from '../middlewares/authenticate';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import type { AuthServiceContract } from '../services/contracts';
import { listUsersQuerySchema } from '../validators/users.validators';

export function createUsersRouter(
  controller: UserController,
  authService: AuthServiceContract,
  jwtSecret: string,
): Router {
  const router = Router();

  router.get(
    '/',
    authenticate(authService, jwtSecret),
    authorize('admin'),
    validate(listUsersQuerySchema, 'query'),
    controller.list,
  );

  return router;
}
