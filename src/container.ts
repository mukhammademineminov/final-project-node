import { createApp } from './app';
import { config } from './config';
import { AuthController } from './controllers/auth.controller';
import { UserController } from './controllers/user.controller';
import { AuthorController } from './controllers/author.controller';
import { CategoryController } from './controllers/category.controller';
import { createAuthRouter } from './routes/auth';
import { createAuthorsRouter } from './routes/authors';
import { createCategoriesRouter } from './routes/categories';
import { createUsersRouter } from './routes/users';
import { AuthService } from './services/auth.service';
import { AuthorService } from './services/author.service';
import { CategoryService } from './services/category.service';
import { UserService } from './services/user.service';
import { SequelizeAuthorRepository } from './repositories/sequelize-author.repository';
import { SequelizeCategoryRepository } from './repositories/sequelize-category.repository';
import { SequelizeUserRepository } from './repositories/sequelize-user.repository';

const userRepository = new SequelizeUserRepository();
const authorRepository = new SequelizeAuthorRepository();
const categoryRepository = new SequelizeCategoryRepository();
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
const authorService = new AuthorService(authorRepository);
const categoryService = new CategoryService(categoryRepository);
const authController = new AuthController(authService);
const userController = new UserController(userService);
const authorController = new AuthorController(authorService);
const categoryController = new CategoryController(categoryService);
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
const authorsRouter = createAuthorsRouter(
  authorController,
  authService,
  config.jwt.secret,
);
const categoriesRouter = createCategoriesRouter(
  categoryController,
  authService,
  config.jwt.secret,
);

export const app = createApp(
  authRouter,
  usersRouter,
  authorsRouter,
  categoriesRouter,
);
export const container = {
  userRepository,
  authorRepository,
  categoryRepository,
  authService,
  authorService,
  categoryService,
  userService,
};
