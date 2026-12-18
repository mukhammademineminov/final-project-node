import type { Express } from 'express';
import { createApp } from './app';
import { config } from './config';
import { ActivityLogController } from './controllers/activity-log.controller';
import { AuthorController } from './controllers/author.controller';
import { AuthController } from './controllers/auth.controller';
import { BookController } from './controllers/book.controller';
import { BookDetailsController } from './controllers/book-details.controller';
import { BorrowController } from './controllers/borrow.controller';
import { CategoryController } from './controllers/category.controller';
import { UserController } from './controllers/user.controller';
import { MongooseActivityLogRepository } from './repositories/mongoose-activity-log.repository';
import { MongooseBookDetailsRepository } from './repositories/mongoose-book-details.repository';
import type {
  ActivityLogRepositoryContract,
  AuthorRepositoryContract,
  BookDetailsRepositoryContract,
  BookRepositoryContract,
  BorrowRepositoryContract,
  CategoryRepositoryContract,
  UserRepositoryContract,
} from './repositories/contracts';
import { SequelizeAuthorRepository } from './repositories/sequelize-author.repository';
import { SequelizeBookRepository } from './repositories/sequelize-book.repository';
import { SequelizeBorrowRepository } from './repositories/sequelize-borrow.repository';
import { SequelizeCategoryRepository } from './repositories/sequelize-category.repository';
import { SequelizeUserRepository } from './repositories/sequelize-user.repository';
import { createActivityLogsRouter } from './routes/activity-logs';
import { createAuthorsRouter } from './routes/authors';
import { createAuthRouter } from './routes/auth';
import { createBooksRouter } from './routes/books';
import { createBorrowsRouter } from './routes/borrows';
import { createCategoriesRouter } from './routes/categories';
import { createHealthRouter } from './routes/health';
import type { DatabaseHealthChecker } from './routes/health';
import { createUsersRouter } from './routes/users';
import { ActivityLogService } from './services/activity-log.service';
import { AuthorService } from './services/author.service';
import { AuthService } from './services/auth.service';
import { BookDetailsService } from './services/book-details.service';
import { BookService } from './services/book.service';
import { BorrowService } from './services/borrow.service';
import { CategoryService } from './services/category.service';
import { UserService } from './services/user.service';
import { initializeAssociations } from './models/associations';

export interface RepositoryImplementations {
  userRepository: UserRepositoryContract;
  authorRepository: AuthorRepositoryContract;
  categoryRepository: CategoryRepositoryContract;
  bookRepository: BookRepositoryContract;
  borrowRepository: BorrowRepositoryContract;
  bookDetailsRepository: BookDetailsRepositoryContract;
  activityLogRepository: ActivityLogRepositoryContract;
}

export interface ContainerOptions {
  jwtSecret?: string;
  jwtExpiresIn?: string;
  bcryptSaltRounds?: number;
  borrowDays?: number;
  corsOrigin?: string;
  healthChecker?: DatabaseHealthChecker;
}

export interface ApplicationContainer extends RepositoryImplementations {
  app: Express;
  authService: AuthService;
  authorService: AuthorService;
  categoryService: CategoryService;
  bookService: BookService;
  borrowService: BorrowService;
  bookDetailsService: BookDetailsService;
  activityLogService: ActivityLogService;
  userService: UserService;
}

function createProductionRepositories(): RepositoryImplementations {
  return {
    userRepository: new SequelizeUserRepository(),
    authorRepository: new SequelizeAuthorRepository(),
    categoryRepository: new SequelizeCategoryRepository(),
    bookRepository: new SequelizeBookRepository(),
    borrowRepository: new SequelizeBorrowRepository(),
    bookDetailsRepository: new MongooseBookDetailsRepository(),
    activityLogRepository: new MongooseActivityLogRepository(),
  };
}

export function createContainer(
  repositories: RepositoryImplementations = createProductionRepositories(),
  options: ContainerOptions = {},
): ApplicationContainer {
  initializeAssociations();
  const jwtSecret = options.jwtSecret ?? config.jwt.secret;
  const jwtExpiresIn = options.jwtExpiresIn ?? config.jwt.expiresIn;
  const bcryptSaltRounds =
    options.bcryptSaltRounds ?? config.bcryptSaltRounds;
  const borrowDays = options.borrowDays ?? config.borrowDays;
  const activityLogService = new ActivityLogService(
    repositories.activityLogRepository,
  );
  const authService = new AuthService(
    repositories.userRepository,
    jwtSecret,
    jwtExpiresIn,
    bcryptSaltRounds,
  );
  const authorService = new AuthorService(repositories.authorRepository);
  const categoryService = new CategoryService(repositories.categoryRepository);
  const bookService = new BookService(
    repositories.bookRepository,
    repositories.authorRepository,
    repositories.categoryRepository,
    repositories.bookDetailsRepository,
    activityLogService,
  );
  const borrowService = new BorrowService(
    repositories.borrowRepository,
    borrowDays,
    activityLogService,
  );
  const bookDetailsService = new BookDetailsService(
    repositories.bookRepository,
    repositories.bookDetailsRepository,
    activityLogService,
  );
  const userService = new UserService(
    repositories.userRepository,
    bcryptSaltRounds,
  );

  const authController = new AuthController(authService);
  const userController = new UserController(userService);
  const authorController = new AuthorController(authorService);
  const categoryController = new CategoryController(categoryService);
  const bookController = new BookController(bookService);
  const borrowController = new BorrowController(borrowService);
  const bookDetailsController = new BookDetailsController(bookDetailsService);
  const activityLogController = new ActivityLogController(activityLogService);
  const healthRouter = options.healthChecker
    ? createHealthRouter(options.healthChecker)
    : undefined;

  const app = createApp(
    createAuthRouter(authController, authService, jwtSecret),
    createUsersRouter(userController, authService, jwtSecret),
    createAuthorsRouter(authorController, authService, jwtSecret),
    createCategoriesRouter(categoryController, authService, jwtSecret),
    createBooksRouter(
      bookController,
      authService,
      jwtSecret,
      borrowController,
      bookDetailsController,
    ),
    createBorrowsRouter(borrowController, authService, jwtSecret),
    createActivityLogsRouter(activityLogController, authService, jwtSecret),
    healthRouter,
    options.corsOrigin ?? config.corsOrigin,
  );

  return {
    ...repositories,
    app,
    authService,
    authorService,
    categoryService,
    bookService,
    borrowService,
    bookDetailsService,
    activityLogService,
    userService,
  };
}

initializeAssociations();
const productionContainer = createContainer();
export const app = productionContainer.app;
export const container: Omit<ApplicationContainer, 'app'> = {
  userRepository: productionContainer.userRepository,
  authorRepository: productionContainer.authorRepository,
  categoryRepository: productionContainer.categoryRepository,
  bookRepository: productionContainer.bookRepository,
  borrowRepository: productionContainer.borrowRepository,
  bookDetailsRepository: productionContainer.bookDetailsRepository,
  activityLogRepository: productionContainer.activityLogRepository,
  authService: productionContainer.authService,
  authorService: productionContainer.authorService,
  categoryService: productionContainer.categoryService,
  bookService: productionContainer.bookService,
  borrowService: productionContainer.borrowService,
  bookDetailsService: productionContainer.bookDetailsService,
  activityLogService: productionContainer.activityLogService,
  userService: productionContainer.userService,
};
