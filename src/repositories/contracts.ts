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
  CreateBookRecordInput,
  ResolveBookStock,
  UpdateBookInput,
} from '../types/book';
import type {
  CreateUserRecordInput,
  UserListQuery,
  UserRecord,
} from '../types/user';
import type {
  BorrowBookStock,
  BorrowListQuery,
  BorrowRecordData,
  CreateBorrowRecordInput,
} from '../types/borrow-record';
import type {
  BookDetailsRecord,
  BookReview,
  AddBookReviewInput,
  UpsertBookDetailsInput,
} from '../types/book-details';
import type {
  ActivityLogQuery,
  ActivityLogRecord,
  CreateActivityLogInput,
} from '../types/activity-log';

export interface RepositoryContract<TEntity, TCreate, TUpdate> {
  findById(id: string): Promise<TEntity | null>;
  findAll(query: ListQuery): Promise<PaginatedResult<TEntity>>;
  create(input: TCreate): Promise<TEntity>;
  update(id: string, input: TUpdate): Promise<TEntity | null>;
  delete(id: string): Promise<boolean>;
}

export interface UserRepositoryContract {
  create(input: CreateUserRecordInput): Promise<UserRecord>;
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  findAll(query: UserListQuery): Promise<PaginatedResult<UserRecord>>;
}

export interface AuthorRepositoryContract {
  create(input: CreateAuthorInput): Promise<AuthorRecord>;
  findById(id: string): Promise<AuthorRecord | null>;
  findAll(query: PaginationQuery): Promise<PaginatedResult<AuthorRecord>>;
  update(id: string, input: UpdateAuthorInput): Promise<AuthorRecord | null>;
  delete(id: string): Promise<boolean>;
  hasBooks(id: string): Promise<boolean>;
}

export interface CategoryRepositoryContract {
  create(input: CreateCategoryInput): Promise<CategoryRecord>;
  findById(id: string): Promise<CategoryRecord | null>;
  findByNameInsensitive(name: string): Promise<CategoryRecord | null>;
  findByIds(ids: readonly string[]): Promise<CategoryRecord[]>;
  findAll(query: PaginationQuery): Promise<PaginatedResult<CategoryRecord>>;
  update(id: string, input: UpdateCategoryInput): Promise<CategoryRecord | null>;
  delete(id: string): Promise<boolean>;
  hasBooks(id: string): Promise<boolean>;
}

export interface BookRepositoryContract {
  create(input: CreateBookRecordInput): Promise<BookRecord>;
  findById(id: string): Promise<BookRecord | null>;
  findAll(query: BookListQuery): Promise<PaginatedResult<BookRecord>>;
  update(
    id: string,
    input: UpdateBookInput,
    resolveStock: ResolveBookStock,
  ): Promise<BookRecord | null>;
  delete(id: string): Promise<boolean>;
}

export interface BookDetailsRepositoryContract {
  findByBookId(bookId: string): Promise<BookDetailsRecord | null>;
  upsert(
    bookId: string,
    input: UpsertBookDetailsInput,
  ): Promise<BookDetailsRecord>;
  upsertReview(
    bookId: string,
    userId: string,
    input: AddBookReviewInput,
  ): Promise<BookDetailsRecord>;
  findReview(bookId: string, userId: string): Promise<BookReview | null>;
  deleteReview(
    bookId: string,
    userId: string,
  ): Promise<BookDetailsRecord | null>;
  deleteByBookId(bookId: string): Promise<void>;
}

export interface ActivityLogRepositoryContract {
  create(input: CreateActivityLogInput): Promise<void>;
  findAll(
    query: ActivityLogQuery,
  ): Promise<PaginatedResult<ActivityLogRecord>>;
}

export interface BorrowTransactionContract {
  lockUser(userId: string): Promise<boolean>;
  lockBook(bookId: string): Promise<BorrowBookStock | null>;
  hasActiveBorrow(userId: string, bookId: string): Promise<boolean>;
  countActiveBorrows(userId: string): Promise<number>;
  createBorrowRecord(input: CreateBorrowRecordInput): Promise<BorrowRecordData>;
  findBorrowRecordForUpdate(id: string): Promise<BorrowRecordData | null>;
  updateBookAvailableCopies(bookId: string, availableCopies: number): Promise<void>;
  markBorrowRecordReturned(
    id: string,
    returnedAt: Date,
  ): Promise<BorrowRecordData>;
}

export interface BorrowRepositoryContract {
  transaction<T>(
    work: (transaction: BorrowTransactionContract) => Promise<T>,
  ): Promise<T>;
  findAll(
    query: BorrowListQuery,
    asOf: Date,
  ): Promise<PaginatedResult<BorrowRecordData>>;
}
