import { Router } from 'express';
import type { RequestHandler } from 'express';
import { BookController } from '../controllers/book.controller';
import { BorrowController } from '../controllers/borrow.controller';
import { authenticate } from '../middlewares/authenticate';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import type { AuthServiceContract } from '../services/contracts';
import {
  bookListQuery,
  bookParamsSchema,
  createBookSchema,
  updateBookSchema,
} from '../validators/book.validators';
import { borrowBookParamsSchema } from '../validators/borrow.validators';

export function createBooksRouter(
  controller: BookController,
  authService: AuthServiceContract,
  jwtSecret: string,
  borrowController: BorrowController,
): Router {
  const router = Router();
  const requireAdmin: RequestHandler[] = [
    authenticate(authService, jwtSecret),
    authorize('admin'),
  ];

  router.get('/', validate(bookListQuery.schema, 'query'), controller.list);
  router.get('/:id', validate(bookParamsSchema, 'params'), controller.getById);
  router.post(
    '/',
    ...requireAdmin,
    validate(createBookSchema),
    controller.create,
  );
  router.post(
    '/:bookId/borrow',
    authenticate(authService, jwtSecret),
    validate(borrowBookParamsSchema, 'params'),
    borrowController.borrow,
  );
  router.put(
    '/:id',
    ...requireAdmin,
    validate(bookParamsSchema, 'params'),
    validate(updateBookSchema),
    controller.update,
  );
  router.patch(
    '/:id',
    ...requireAdmin,
    validate(bookParamsSchema, 'params'),
    validate(updateBookSchema),
    controller.update,
  );
  router.delete(
    '/:id',
    ...requireAdmin,
    validate(bookParamsSchema, 'params'),
    controller.delete,
  );

  return router;
}
