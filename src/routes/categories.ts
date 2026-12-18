import { Router } from 'express';
import type { RequestHandler } from 'express';
import { CategoryController } from '../controllers/category.controller';
import { authenticate } from '../middlewares/authenticate';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import type { AuthServiceContract } from '../services/contracts';
import {
  categoryListQuery,
  categoryParamsSchema,
  createCategorySchema,
  updateCategorySchema,
} from '../validators/category.validators';

export function createCategoriesRouter(
  controller: CategoryController,
  authService: AuthServiceContract,
  jwtSecret: string,
): Router {
  const router = Router();
  const requireAdmin: RequestHandler[] = [
    authenticate(authService, jwtSecret),
    authorize('admin'),
  ];

  router.get(
    '/',
    validate(categoryListQuery.schema, 'query'),
    controller.list,
  );
  router.get(
    '/:id',
    validate(categoryParamsSchema, 'params'),
    controller.getById,
  );
  router.post(
    '/',
    ...requireAdmin,
    validate(createCategorySchema),
    controller.create,
  );
  router.put(
    '/:id',
    ...requireAdmin,
    validate(categoryParamsSchema, 'params'),
    validate(updateCategorySchema),
    controller.update,
  );
  router.patch(
    '/:id',
    ...requireAdmin,
    validate(categoryParamsSchema, 'params'),
    validate(updateCategorySchema),
    controller.update,
  );
  router.delete(
    '/:id',
    ...requireAdmin,
    validate(categoryParamsSchema, 'params'),
    controller.delete,
  );

  return router;
}
