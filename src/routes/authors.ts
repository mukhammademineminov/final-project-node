import { Router } from 'express';
import type { RequestHandler } from 'express';
import { AuthorController } from '../controllers/author.controller';
import { authenticate } from '../middlewares/authenticate';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import type { AuthServiceContract } from '../services/contracts';
import {
  authorListQuery,
  authorParamsSchema,
  createAuthorSchema,
  updateAuthorSchema,
} from '../validators/author.validators';

export function createAuthorsRouter(
  controller: AuthorController,
  authService: AuthServiceContract,
  jwtSecret: string,
): Router {
  const router = Router();
  const requireAdmin: RequestHandler[] = [
    authenticate(authService, jwtSecret),
    authorize('admin'),
  ];

  router.get('/', validate(authorListQuery.schema, 'query'), controller.list);
  router.get('/:id', validate(authorParamsSchema, 'params'), controller.getById);
  router.post(
    '/',
    ...requireAdmin,
    validate(createAuthorSchema),
    controller.create,
  );
  router.put(
    '/:id',
    ...requireAdmin,
    validate(authorParamsSchema, 'params'),
    validate(updateAuthorSchema),
    controller.update,
  );
  router.patch(
    '/:id',
    ...requireAdmin,
    validate(authorParamsSchema, 'params'),
    validate(updateAuthorSchema),
    controller.update,
  );
  router.delete(
    '/:id',
    ...requireAdmin,
    validate(authorParamsSchema, 'params'),
    controller.delete,
  );

  return router;
}
