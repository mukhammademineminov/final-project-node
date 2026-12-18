import type { ListQuery, PaginatedResult } from '../types/pagination';
import type { PaginationQuery } from '../types/pagination';
import type {
  AuthorRecord,
  CreateAuthorInput,
  UpdateAuthorInput,
} from '../types/author';
import type {
  CategoryRecord,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '../types/category';
import type {
  BookListQuery,
  BookRecord,
  CreateBookInput,
  UpdateBookInput,
} from '../types/book';
import type {
  LoginInput,
  RegisterInput,
  SafeUser,
  UserListQuery,
} from '../types/user';
import type {
  BorrowActor,
  BorrowListQuery,
  BorrowRecordView,
} from '../types/borrow-record';
import type {
  ActivityLogQuery,
  ActivityLogRecord,
  CreateActivityLogInput,
} from '../types/activity-log';
import type {
  AddBookReviewInput,
  BookDetailsRecord,
  ReviewActor,
  UpsertBookDetailsInput,
} from '../types/book-details';

export type { ListQuery, PaginatedResult } from '../types/pagination';

export interface ServiceContract<TEntity, TCreate, TUpdate> {
  findById(id: string): Promise<TEntity | null>;
  list(query: ListQuery): Promise<PaginatedResult<TEntity>>;
  create(input: TCreate): Promise<TEntity>;
  update(id: string, input: TUpdate): Promise<TEntity | null>;
  delete(id: string): Promise<boolean>;
}

export interface AuthServiceContract {
  register(input: RegisterInput): Promise<SafeUser>;
  login(input: LoginInput): Promise<{ token: string; user: SafeUser }>;
  getCurrentUser(id: string): Promise<SafeUser | null>;
}

export interface UserServiceContract {
  listUsers(query: UserListQuery): Promise<PaginatedResult<SafeUser>>;
  createAdmin(input: RegisterInput): Promise<SafeUser>;
}

export interface AuthorServiceContract {
  list(query: PaginationQuery): Promise<PaginatedResult<AuthorRecord>>;
  getById(id: string): Promise<AuthorRecord>;
  create(input: CreateAuthorInput): Promise<AuthorRecord>;
  update(id: string, input: UpdateAuthorInput): Promise<AuthorRecord>;
  delete(id: string): Promise<void>;
}

export interface CategoryServiceContract {
  list(query: PaginationQuery): Promise<PaginatedResult<CategoryRecord>>;
  getById(id: string): Promise<CategoryRecord>;
  create(input: CreateCategoryInput): Promise<CategoryRecord>;
  update(id: string, input: UpdateCategoryInput): Promise<CategoryRecord>;
  delete(id: string): Promise<void>;
}

export interface BookServiceContract {
  list(query: BookListQuery): Promise<PaginatedResult<BookRecord>>;
  getById(id: string): Promise<BookRecord>;
  create(input: CreateBookInput, actorUserId: string): Promise<BookRecord>;
  update(id: string, input: UpdateBookInput): Promise<BookRecord>;
  delete(id: string, actorUserId: string): Promise<void>;
}

export interface BorrowServiceContract {
  borrow(userId: string, bookId: string): Promise<BorrowRecordView>;
  returnBorrow(
    borrowRecordId: string,
    actor: BorrowActor,
  ): Promise<BorrowRecordView>;
  listMine(
    userId: string,
    query: BorrowListQuery,
  ): Promise<PaginatedResult<BorrowRecordView>>;
  listAll(
    query: BorrowListQuery,
  ): Promise<PaginatedResult<BorrowRecordView>>;
}

export interface ActivityLogServiceContract {
  record(input: CreateActivityLogInput): Promise<void>;
  list(query: ActivityLogQuery): Promise<PaginatedResult<ActivityLogRecord>>;
}

export interface BookDetailsServiceContract {
  getDetails(bookId: string): Promise<BookDetailsRecord>;
  upsertDetails(
    bookId: string,
    input: UpsertBookDetailsInput,
  ): Promise<BookDetailsRecord>;
  addReview(
    bookId: string,
    input: AddBookReviewInput,
    userId: string,
  ): Promise<BookDetailsRecord>;
  deleteReview(
    bookId: string,
    reviewUserId: string,
    actor: ReviewActor,
  ): Promise<BookDetailsRecord>;
}
