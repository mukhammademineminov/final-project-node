import { createApp } from './app';
import { config } from './config';
import { AuthController } from './controllers/auth.controller';
import { UserController } from './controllers/user.controller';
import { BookController } from './controllers/book.controller';
import { BorrowController } from './controllers/borrow.controller';
import { BookDetailsController } from './controllers/book-details.controller';
import { ActivityLogController } from './controllers/activity-log.controller';
import { AuthorController } from './controllers/author.controller';
import { CategoryController } from './controllers/category.controller';
import { createAuthRouter } from './routes/auth';
import { createBooksRouter } from './routes/books';
import { createBorrowsRouter } from './routes/borrows';
import { createActivityLogsRouter } from './routes/activity-logs';
import { createAuthorsRouter } from './routes/authors';
import { createCategoriesRouter } from './routes/categories';
import { createUsersRouter } from './routes/users';
import { AuthService } from './services/auth.service';
import { AuthorService } from './services/author.service';
import { CategoryService } from './services/category.service';
import { UserService } from './services/user.service';
import { BookService } from './services/book.service';
import { BorrowService } from './services/borrow.service';
import { BookDetailsService } from './services/book-details.service';
import { ActivityLogService } from './services/activity-log.service';
import { SequelizeAuthorRepository } from './repositories/sequelize-author.repository';
import { SequelizeCategoryRepository } from './repositories/sequelize-category.repository';
import { SequelizeUserRepository } from './repositories/sequelize-user.repository';
import { SequelizeBookRepository } from './repositories/sequelize-book.repository';
import { SequelizeBorrowRepository } from './repositories/sequelize-borrow.repository';
import { MongooseBookDetailsRepository } from './repositories/mongoose-book-details.repository';
import { MongooseActivityLogRepository } from './repositories/mongoose-activity-log.repository';
import { initializeAssociations } from './models/associations';

initializeAssociations();
const userRepository = new SequelizeUserRepository();
const authorRepository = new SequelizeAuthorRepository();
const categoryRepository = new SequelizeCategoryRepository();
const bookRepository = new SequelizeBookRepository();
const borrowRepository = new SequelizeBorrowRepository();
const bookDetailsRepository = new MongooseBookDetailsRepository();
const activityLogRepository = new MongooseActivityLogRepository();
const activityLogService = new ActivityLogService(activityLogRepository);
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
const bookService = new BookService(
  bookRepository,
  authorRepository,
  categoryRepository,
  bookDetailsRepository,
  activityLogService,
);
const borrowService = new BorrowService(
  borrowRepository,
  config.borrowDays,
  activityLogService,
);
const bookDetailsService = new BookDetailsService(
  bookRepository,
  bookDetailsRepository,
  activityLogService,
);
const authController = new AuthController(authService);
const userController = new UserController(userService);
const authorController = new AuthorController(authorService);
const categoryController = new CategoryController(categoryService);
const bookController = new BookController(bookService);
const borrowController = new BorrowController(borrowService);
const bookDetailsController = new BookDetailsController(bookDetailsService);
const activityLogController = new ActivityLogController(activityLogService);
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
const booksRouter = createBooksRouter(
  bookController,
  authService,
  config.jwt.secret,
  borrowController,
  bookDetailsController,
);
const borrowsRouter = createBorrowsRouter(
  borrowController,
  authService,
  config.jwt.secret,
);
const activityLogsRouter = createActivityLogsRouter(
  activityLogController,
  authService,
  config.jwt.secret,
);

export const app = createApp(
  authRouter,
  usersRouter,
  authorsRouter,
  categoriesRouter,
  booksRouter,
  borrowsRouter,
  activityLogsRouter,
);
export const container = {
  userRepository,
  authorRepository,
  categoryRepository,
  bookRepository,
  borrowRepository,
  bookDetailsRepository,
  activityLogRepository,
  authService,
  authorService,
  categoryService,
  bookService,
  borrowService,
  bookDetailsService,
  activityLogService,
  userService,
};
