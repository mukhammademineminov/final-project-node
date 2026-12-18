import { createApp } from './app';
import { config } from './config';
import { AuthController } from './controllers/auth.controller';
import { UserController } from './controllers/user.controller';
import { BookController } from './controllers/book.controller';
import { BorrowController } from './controllers/borrow.controller';
import { AuthorController } from './controllers/author.controller';
import { CategoryController } from './controllers/category.controller';
import { createAuthRouter } from './routes/auth';
import { createBooksRouter } from './routes/books';
import { createBorrowsRouter } from './routes/borrows';
import { createAuthorsRouter } from './routes/authors';
import { createCategoriesRouter } from './routes/categories';
import { createUsersRouter } from './routes/users';
import { AuthService } from './services/auth.service';
import { AuthorService } from './services/author.service';
import { CategoryService } from './services/category.service';
import { UserService } from './services/user.service';
import { BookService } from './services/book.service';
import { BorrowService } from './services/borrow.service';
import { SequelizeAuthorRepository } from './repositories/sequelize-author.repository';
import { SequelizeCategoryRepository } from './repositories/sequelize-category.repository';
import { SequelizeUserRepository } from './repositories/sequelize-user.repository';
import { SequelizeBookRepository } from './repositories/sequelize-book.repository';
import { SequelizeBorrowRepository } from './repositories/sequelize-borrow.repository';
import { initializeAssociations } from './models/associations';

initializeAssociations();
const userRepository = new SequelizeUserRepository();
const authorRepository = new SequelizeAuthorRepository();
const categoryRepository = new SequelizeCategoryRepository();
const bookRepository = new SequelizeBookRepository();
const borrowRepository = new SequelizeBorrowRepository();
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
);
const borrowService = new BorrowService(borrowRepository, config.borrowDays);
const authController = new AuthController(authService);
const userController = new UserController(userService);
const authorController = new AuthorController(authorService);
const categoryController = new CategoryController(categoryService);
const bookController = new BookController(bookService);
const borrowController = new BorrowController(borrowService);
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
);
const borrowsRouter = createBorrowsRouter(
  borrowController,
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
);
export const container = {
  userRepository,
  authorRepository,
  categoryRepository,
  bookRepository,
  borrowRepository,
  authService,
  authorService,
  categoryService,
  bookService,
  borrowService,
  userService,
};
