import { Router } from 'express';
import { ActivityLogController } from '../controllers/activity-log.controller';
import { authenticate } from '../middlewares/authenticate';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import type { AuthServiceContract } from '../services/contracts';
import { activityLogListQuery } from '../validators/activity-log.validators';

export function createActivityLogsRouter(
  controller: ActivityLogController,
  authService: AuthServiceContract,
  jwtSecret: string,
): Router {
  const router = Router();
  router.get(
    '/',
    authenticate(authService, jwtSecret),
    authorize('admin'),
    validate(activityLogListQuery.schema, 'query'),
    controller.list,
  );
  return router;
}
