import { Router } from 'express';
import { BorrowController } from '../controllers/borrow.controller';
import { authenticate } from '../middlewares/authenticate';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import type { AuthServiceContract } from '../services/contracts';
import {
  adminBorrowListQuery,
  borrowParamsSchema,
  myBorrowListQuery,
} from '../validators/borrow.validators';

export function createBorrowsRouter(
  controller: BorrowController,
  authService: AuthServiceContract,
  jwtSecret: string,
): Router {
  const router = Router();

  router.get(
    '/me',
    authenticate(authService, jwtSecret),
    validate(myBorrowListQuery.schema, 'query'),
    controller.listMine,
  );
  router.get(
    '/',
    authenticate(authService, jwtSecret),
    authorize('admin'),
    validate(adminBorrowListQuery.schema, 'query'),
    controller.listAll,
  );
  router.post(
    '/:id/return',
    authenticate(authService, jwtSecret),
    validate(borrowParamsSchema, 'params'),
    controller.returnBook,
  );

  return router;
}
