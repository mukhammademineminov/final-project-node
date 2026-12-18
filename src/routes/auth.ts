import { Router } from 'express';
import type { RequestHandler } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { authenticate } from '../middlewares/authenticate';
import { validate } from '../middlewares/validate';
import type { AuthServiceContract } from '../services/contracts';
import { loginSchema, registerSchema } from '../validators/auth.validators';

export function createAuthRouter(
  controller: AuthController,
  authService: AuthServiceContract,
  jwtSecret: string,
): Router {
  const router = Router();
  const requireAuthentication: RequestHandler = authenticate(
    authService,
    jwtSecret,
  );

  router.post(
    '/register',
    validate(registerSchema),
    controller.register,
  );
  router.post('/login', validate(loginSchema), controller.login);
  router.get('/me', requireAuthentication, controller.me);

  return router;
}
