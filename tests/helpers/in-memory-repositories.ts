import { randomUUID } from 'node:crypto';
import type {
  ActivityLogRepositoryContract,
  AuthorRepositoryContract,
  BookDetailsRepositoryContract,
  BookRepositoryContract,
  BorrowRepositoryContract,
  BorrowTransactionContract,
  CategoryRepositoryContract,
  UserRepositoryContract,
  RepositoryContract,
} from '../../src/repositories/contracts';
import type { ActivityLogQuery, ActivityLogRecord, CreateActivityLogInput } from '../../src/types/activity-log';
import type { AuthorRecord, CreateAuthorInput, UpdateAuthorInput } from '../../src/types/author';
import type { BookRecord, BookStock, CreateBookRecordInput, ResolveBookStock, UpdateBookInput, BookListQuery } from '../../src/types/book';
import type { BookDetailsRecord, BookReview, AddBookReviewInput, UpsertBookDetailsInput } from '../../src/types/book-details';
import type { BorrowBookStock, BorrowListQuery, BorrowRecordData, CreateBorrowRecordInput } from '../../src/types/borrow-record';
import type { CategoryRecord, CreateCategoryInput, UpdateCategoryInput } from '../../src/types/category';
import type { PaginatedResult, PaginationQuery } from '../../src/types/pagination';
import type { CreateUserRecordInput, UserListQuery, UserRecord } from '../../src/types/user';
import type { RepositoryImplementations } from '../../src/container';

type SortValue = string | number | Date | null | undefined;

function compareValues(left: SortValue, right: SortValue): number {
  const leftValue = left instanceof Date ? left.getTime() : left;
  const rightValue = right instanceof Date ? right.getTime() : right;

  if (leftValue === rightValue) {
    return 0;
  }
  if (leftValue === null || leftValue === undefined) {
    return -1;
  }
  if (rightValue === null || rightValue === undefined) {
    return 1;
  }
  if (typeof leftValue === 'number' && typeof rightValue === 'number') {
    return leftValue - rightValue;
  }
  return String(leftValue).localeCompare(String(rightValue));
}

function paginate<T>(
  records: T[],
  page: number,
  limit: number,
  sortOrder: 'asc' | 'desc',
  getSortValue: (record: T) => SortValue,
): PaginatedResult<T> {
  const sorted = [...records].sort((left, right) => {
    const result = compareValues(getSortValue(left), getSortValue(right));
    return sortOrder === 'asc' ? result : -result;
  });
  const offset = (page - 1) * limit;
  return {
    data: sorted.slice(offset, offset + limit),
    page,
    limit,
    total: records.length,
    totalPages: Math.ceil(records.length / limit),
  };
}

function matchesSearch(value: string | null, search: string | undefined): boolean {
  return !search || value?.toLowerCase().includes(search.toLowerCase()) === true;
}

function cloneReview(review: BookReview): BookReview {
  return { ...review, createdAt: new Date(review.createdAt) };
}

function cloneDetails(details: BookDetailsRecord): BookDetailsRecord {
  return {
    ...details,
    tags: [...details.tags],
    reviews: details.reviews.map(cloneReview),
  };
}

export function createInMemoryRepositories(): RepositoryImplementations {
  const users = new Map<string, UserRecord>();
  const authors = new Map<string, AuthorRecord>();
  const categories = new Map<string, CategoryRecord>();
  const books = new Map<string, BookRecord>();
  const borrows = new Map<string, BorrowRecordData>();
  const details = new Map<string, BookDetailsRecord>();
  const activityLogs = new Map<string, ActivityLogRecord>();

  const userRepository: UserRepositoryContract = {
    async create(input: CreateUserRecordInput): Promise<UserRecord> {
      const now = new Date();
      const user: UserRecord = {
        id: randomUUID(),
        ...input,
        email: input.email.toLowerCase(),
        createdAt: now,
        updatedAt: now,
      };
      users.set(user.id, user);
      return user;
    },
    async findByEmail(email: string): Promise<UserRecord | null> {
      return (
        [...users.values()].find(
          (user) => user.email === email.trim().toLowerCase(),
        ) ?? null
      );
    },
    async findById(id: string): Promise<UserRecord | null> {
      return users.get(id) ?? null;
    },
    async findAll(query: UserListQuery): Promise<PaginatedResult<UserRecord>> {
      const result = paginate(
        [...users.values()],
        query.page,
        query.limit,
        'desc',
        (user) => user.createdAt,
      );
      return result;
    },
  };

  const authorRepository: AuthorRepositoryContract = {
    async create(input: CreateAuthorInput): Promise<AuthorRecord> {
      const now = new Date();
      const author: AuthorRecord = {
        id: randomUUID(),
        name: input.name,
        bio: input.bio ?? null,
        nationality: input.nationality ?? null,
        birthYear: input.birthYear ?? null,
        createdAt: now,
        updatedAt: now,
      };
      authors.set(author.id, author);
      return author;
    },
    async findById(id: string): Promise<AuthorRecord | null> {
      return authors.get(id) ?? null;
    },
    async findAll(query: PaginationQuery): Promise<PaginatedResult<AuthorRecord>> {
      const filtered = [...authors.values()].filter((author) =>
        matchesSearch(author.name, query.search),
      );
      const getSortValue = (author: AuthorRecord): SortValue => {
        switch (query.sortBy) {
          case 'nationality':
            return author.nationality;
          case 'birthYear':
            return author.birthYear;
          case 'createdAt':
            return author.createdAt;
          default:
            return author.name;
        }
      };
      return paginate(
        filtered,
        query.page,
        query.limit,
        query.sortOrder,
        getSortValue,
      );
    },
    async update(
      id: string,
      input: UpdateAuthorInput,
    ): Promise<AuthorRecord | null> {
      const author = authors.get(id);
      if (!author) {
        return null;
      }
      const updated = { ...author, ...input, updatedAt: new Date() };
      authors.set(id, updated);
      return updated;
    },
    async delete(id: string): Promise<boolean> {
      return authors.delete(id);
    },
    async hasBooks(id: string): Promise<boolean> {
      return [...books.values()].some((book) => book.authorId === id);
    },
  };

  const categoryRepository: CategoryRepositoryContract = {
    async create(input: CreateCategoryInput): Promise<CategoryRecord> {
      const now = new Date();
      const category: CategoryRecord = {
        id: randomUUID(),
        name: input.name,
        description: input.description ?? null,
        createdAt: now,
        updatedAt: now,
      };
      categories.set(category.id, category);
      return category;
    },
    async findById(id: string): Promise<CategoryRecord | null> {
      return categories.get(id) ?? null;
    },
    async findByNameInsensitive(name: string): Promise<CategoryRecord | null> {
      return (
        [...categories.values()].find(
          (category) =>
            category.name.toLowerCase() === name.trim().toLowerCase(),
        ) ?? null
      );
    },
    async findByIds(ids: readonly string[]): Promise<CategoryRecord[]> {
      return ids
        .map((id) => categories.get(id))
        .filter((category): category is CategoryRecord => category !== undefined);
    },
    async findAll(
      query: PaginationQuery,
    ): Promise<PaginatedResult<CategoryRecord>> {
      const filtered = [...categories.values()].filter((category) =>
        matchesSearch(category.name, query.search),
      );
      return paginate(
        filtered,
        query.page,
        query.limit,
        query.sortOrder,
        (category) =>
          query.sortBy === 'createdAt' ? category.createdAt : category.name,
      );
    },
    async update(
      id: string,
      input: UpdateCategoryInput,
    ): Promise<CategoryRecord | null> {
      const category = categories.get(id);
      if (!category) {
        return null;
      }
      const updated = { ...category, ...input, updatedAt: new Date() };
      categories.set(id, updated);
      return updated;
    },
    async delete(id: string): Promise<boolean> {
      return categories.delete(id);
    },
    async hasBooks(id: string): Promise<boolean> {
      return [...books.values()].some((book) =>
        book.categories.some((category) => category.id === id),
      );
    },
  };

  const resolveAuthor = (authorId: string): AuthorRecord | null =>
    authors.get(authorId) ?? null;
  const resolveCategories = (categoryIds: readonly string[] = []) =>
    categoryIds
      .map((id) => categories.get(id))
      .filter((category): category is CategoryRecord => category !== undefined);

  const bookRepository: BookRepositoryContract = {
    async create(input: CreateBookRecordInput): Promise<BookRecord> {
      const now = new Date();
      const { categoryIds = [], ...bookInput } = input;
      const book: BookRecord = {
        id: randomUUID(),
        ...bookInput,
        publishedYear: input.publishedYear ?? null,
        author: resolveAuthor(input.authorId),
        categories: resolveCategories(categoryIds),
        createdAt: now,
        updatedAt: now,
      };
      books.set(book.id, book);
      return book;
    },
    async findById(id: string): Promise<BookRecord | null> {
      return books.get(id) ?? null;
    },
    async findAll(
      query: BookListQuery,
    ): Promise<PaginatedResult<BookRecord>> {
      const filtered = [...books.values()].filter((book) => {
        if (query.authorId && book.authorId !== query.authorId) {
          return false;
        }
        if (
          query.categoryId &&
          !book.categories.some((category) => category.id === query.categoryId)
        ) {
          return false;
        }
        if (
          query.publishedYearFrom !== undefined &&
          (book.publishedYear === null ||
            book.publishedYear < query.publishedYearFrom)
        ) {
          return false;
        }
        if (
          query.publishedYearTo !== undefined &&
          (book.publishedYear === null ||
            book.publishedYear > query.publishedYearTo)
        ) {
          return false;
        }
        if (query.availableOnly && book.availableCopies <= 0) {
          return false;
        }
        if (query.search) {
          const titleMatch = matchesSearch(book.title, query.search);
          const authorMatch = matchesSearch(book.author?.name ?? null, query.search);
          if (!titleMatch && !authorMatch) {
            return false;
          }
        }
        return true;
      });
      return paginate(
        filtered,
        query.page,
        query.limit,
        query.sortOrder,
        (book) => {
          switch (query.sortBy) {
            case 'publishedYear':
              return book.publishedYear;
            case 'createdAt':
              return book.createdAt;
            default:
              return book.title;
          }
        },
      );
    },
    async update(
      id: string,
      input: UpdateBookInput,
      resolveStock: ResolveBookStock,
    ): Promise<BookRecord | null> {
      const book = books.get(id);
      if (!book) {
        return null;
      }
      const { categoryIds, ...bookInput } = input;
      const stock = resolveStock({
        totalCopies: book.totalCopies,
        availableCopies: book.availableCopies,
      });
      const updated: BookRecord = {
        ...book,
        ...bookInput,
        ...stock,
        author: bookInput.authorId
          ? resolveAuthor(bookInput.authorId)
          : book.author,
        categories:
          categoryIds === undefined
            ? book.categories
            : resolveCategories(categoryIds),
        updatedAt: new Date(),
      };
      books.set(id, updated);
      return updated;
    },
    async delete(id: string): Promise<boolean> {
      return books.delete(id);
    },
  };

  const borrowRepository: BorrowRepositoryContract = {
    async transaction<T>(
      work: (transaction: BorrowTransactionContract) => Promise<T>,
    ): Promise<T> {
      const stockSnapshot = new Map(
        [...books.entries()].map(([id, book]) => [id, book.availableCopies]),
      );
      const borrowSnapshot = new Map(
        [...borrows.entries()].map(([id, record]) => [
          id,
          { ...record },
        ]),
      );
      const transaction: BorrowTransactionContract = {
        async lockUser(userId: string): Promise<boolean> {
          return users.has(userId);
        },
        async lockBook(bookId: string): Promise<BorrowBookStock | null> {
          const book = books.get(bookId);
          return book
            ? {
                id: book.id,
                totalCopies: book.totalCopies,
                availableCopies: book.availableCopies,
              }
            : null;
        },
        async hasActiveBorrow(userId: string, bookId: string): Promise<boolean> {
          return [...borrows.values()].some(
            (record) =>
              record.userId === userId &&
              record.bookId === bookId &&
              record.status === 'active',
          );
        },
        async countActiveBorrows(userId: string): Promise<number> {
          return [...borrows.values()].filter(
            (record) =>
              record.userId === userId && record.status === 'active',
          ).length;
        },
        async createBorrowRecord(
          input: CreateBorrowRecordInput,
        ): Promise<BorrowRecordData> {
          const record: BorrowRecordData = {
            id: randomUUID(),
            ...input,
            returnedAt: null,
            createdAt: input.borrowedAt,
            updatedAt: input.borrowedAt,
          };
          borrows.set(record.id, record);
          return record;
        },
        async findBorrowRecordForUpdate(
          id: string,
        ): Promise<BorrowRecordData | null> {
          return borrows.get(id) ?? null;
        },
        async updateBookAvailableCopies(
          bookId: string,
          availableCopies: number,
        ): Promise<void> {
          const book = books.get(bookId);
          if (!book) {
            throw new Error('Book missing from in-memory transaction');
          }
          books.set(bookId, { ...book, availableCopies });
        },
        async markBorrowRecordReturned(
          id: string,
          returnedAt: Date,
        ): Promise<BorrowRecordData> {
          const record = borrows.get(id);
          if (!record) {
            throw new Error('Borrow record missing from in-memory transaction');
          }
          const updated = {
            ...record,
            returnedAt,
            status: 'returned' as const,
            updatedAt: returnedAt,
          };
          borrows.set(id, updated);
          return updated;
        },
      };

      try {
        return await work(transaction);
      } catch (error: unknown) {
        for (const [id, availableCopies] of stockSnapshot) {
          const book = books.get(id);
          if (book) {
            books.set(id, { ...book, availableCopies });
          }
        }
        borrows.clear();
        for (const [id, record] of borrowSnapshot) {
          borrows.set(id, record);
        }
        throw error;
      }
    },
    async findAll(
      query: BorrowListQuery,
      asOf: Date,
    ): Promise<PaginatedResult<BorrowRecordData>> {
      const filtered = [...borrows.values()].filter((record) => {
        if (query.status && record.status !== query.status) {
          return false;
        }
        if (query.userId && record.userId !== query.userId) {
          return false;
        }
        if (query.bookId && record.bookId !== query.bookId) {
          return false;
        }
        const overdue =
          record.status === 'active' && record.dueDate.getTime() < asOf.getTime();
        if (query.overdue !== undefined && overdue !== query.overdue) {
          return false;
        }
        return true;
      });
      return paginate(
        filtered,
        query.page,
        query.limit,
        query.sortOrder,
        (record) => {
          switch (query.sortBy) {
            case 'dueDate':
              return record.dueDate;
            case 'createdAt':
              return record.createdAt;
            default:
              return record.borrowedAt;
          }
        },
      );
    },
  };

  const bookDetailsRepository: BookDetailsRepositoryContract = {
    async findByBookId(bookId: string): Promise<BookDetailsRecord | null> {
      const record = details.get(bookId);
      return record ? cloneDetails(record) : null;
    },
    async upsert(
      bookId: string,
      input: UpsertBookDetailsInput,
    ): Promise<BookDetailsRecord> {
      const current = details.get(bookId) ?? {
        bookId,
        description: '',
        tags: [],
        language: '',
        pageCount: null,
        publisher: '',
        reviews: [],
        averageRating: 0,
        reviewCount: 0,
      };
      const updated = { ...current, ...input, tags: [...input.tags] };
      details.set(bookId, updated);
      return cloneDetails(updated);
    },
    async upsertReview(
      bookId: string,
      userId: string,
      input: AddBookReviewInput,
    ): Promise<BookDetailsRecord> {
      const current = details.get(bookId) ?? {
        bookId,
        description: '',
        tags: [],
        language: '',
        pageCount: null,
        publisher: '',
        reviews: [],
        averageRating: 0,
        reviewCount: 0,
      };
      const existing = current.reviews.find((review) => review.userId === userId);
      const reviews = current.reviews.filter((review) => review.userId !== userId);
      reviews.push({
        userId,
        ...input,
        createdAt: existing?.createdAt ?? new Date(),
      });
      const updated = {
        ...current,
        reviews,
        reviewCount: reviews.length,
        averageRating:
          reviews.reduce((sum, review) => sum + review.rating, 0) /
          reviews.length,
      };
      details.set(bookId, updated);
      return cloneDetails(updated);
    },
    async findReview(
      bookId: string,
      userId: string,
    ): Promise<BookReview | null> {
      const review = details
        .get(bookId)
        ?.reviews.find((item) => item.userId === userId);
      return review ? cloneReview(review) : null;
    },
    async deleteReview(
      bookId: string,
      userId: string,
    ): Promise<BookDetailsRecord | null> {
      const current = details.get(bookId);
      if (!current) {
        return null;
      }
      const reviews = current.reviews.filter((review) => review.userId !== userId);
      if (reviews.length === current.reviews.length) {
        return null;
      }
      const updated = {
        ...current,
        reviews,
        reviewCount: reviews.length,
        averageRating:
          reviews.length === 0
            ? 0
            : reviews.reduce((sum, review) => sum + review.rating, 0) /
              reviews.length,
      };
      details.set(bookId, updated);
      return cloneDetails(updated);
    },
    async deleteByBookId(bookId: string): Promise<void> {
      details.delete(bookId);
    },
  };

  const activityLogRepository: ActivityLogRepositoryContract = {
    async create(input: CreateActivityLogInput): Promise<void> {
      const record: ActivityLogRecord = {
        id: randomUUID(),
        action: input.action,
        userId: input.userId,
        bookId: input.bookId ?? null,
        meta: { ...input.meta },
        createdAt: new Date(),
      };
      activityLogs.set(record.id, record);
    },
    async findAll(
      query: ActivityLogQuery,
    ): Promise<PaginatedResult<ActivityLogRecord>> {
      const filtered = [...activityLogs.values()].filter(
        (record) =>
          (!query.action || record.action === query.action) &&
          (!query.userId || record.userId === query.userId),
      );
      return paginate(
        filtered,
        query.page,
        query.limit,
        'desc',
        (record) => record.createdAt,
      );
    },
  };

  return {
    userRepository,
    authorRepository,
    categoryRepository,
    bookRepository,
    borrowRepository,
    bookDetailsRepository,
    activityLogRepository,
  };
}
