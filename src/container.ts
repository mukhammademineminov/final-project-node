import { createApp } from './app';
import { config } from './config';
import { AuthController } from './controllers/auth.controller';
import { UserController } from './controllers/user.controller';
import { createAuthRouter } from './routes/auth';
import { createUsersRouter } from './routes/users';
import { AuthService } from './services/auth.service';
import { UserService } from './services/user.service';
import { SequelizeUserRepository } from './repositories/sequelize-user.repository';

const userRepository = new SequelizeUserRepository();
const authService = new AuthService(
  userRepository,
  config.jwt.secret,
  config.jwt.expiresIn,
  config.bcryptSaltRounds,
);
const userService = new UserService(
  userRepository,
  config.bcryptSaltRounds,
);
const authController = new AuthController(authService);
const userController = new UserController(userService);
const authRouter = createAuthRouter(
  authController,
  authService,
  config.jwt.secret,
);
const usersRouter = createUsersRouter(
  userController,
  authService,
  config.jwt.secret,
);

export const app = createApp(authRouter, usersRouter);
export const container = {
  userRepository,
  authService,
  userService,
};
