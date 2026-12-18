import type {
  AuthorRepositoryContract,
  BookRepositoryContract,
  BookDetailsRepositoryContract,
  CategoryRepositoryContract,
} from '../repositories/contracts';
import type { BookListQuery, BookRecord } from '../types/book';
import type { CreateBookInput, UpdateBookInput } from '../types/book';
import type { PaginatedResult } from '../types/pagination';
import type { BookServiceContract } from './contracts';
import type { ActivityLogServiceContract } from './contracts';
import { AppError } from '../utils/app-error';
import { assertValid } from '../utils/validation';
import { bookParamsSchema, createBookSchema, updateBookSchema } from '../validators/book.validators';

export class BookService implements BookServiceContract {
  constructor(
    private readonly bookRepository: BookRepositoryContract,
    private readonly authorRepository: AuthorRepositoryContract,
    private readonly categoryRepository: CategoryRepositoryContract,
    private readonly bookDetailsRepository: BookDetailsRepositoryContract,
    private readonly activityLogService: ActivityLogServiceContract,
  ) {}

  list(query: BookListQuery): Promise<PaginatedResult<BookRecord>> {
    return this.bookRepository.findAll(query);
  }

  async getById(id: string): Promise<BookRecord> {
    assertValid(bookParamsSchema, { id });
    const book = await this.bookRepository.findById(id);
    if (!book) {
      throw new AppError(404, 'Book not found');
    }
    return book;
  }

  async create(
    input: CreateBookInput,
    actorUserId: string,
  ): Promise<BookRecord> {
    assertValid(createBookSchema, input);
    await this.ensureReferencesExist(input.authorId, input.categoryIds);

    const book = await this.bookRepository.create({
      ...input,
      title: input.title.trim(),
      isbn: input.isbn.trim().toUpperCase(),
      availableCopies: input.totalCopies,
    });
    await this.activityLogService.record({
      action: 'BOOK_CREATED',
      userId: actorUserId,
      bookId: book.id,
      meta: { title: book.title },
    });
    return book;
  }

  async update(id: string, input: UpdateBookInput): Promise<BookRecord> {
    assertValid(bookParamsSchema, { id });
    assertValid(updateBookSchema, input);

    const current = await this.bookRepository.findById(id);
    if (!current) {
      throw new AppError(404, 'Book not found');
    }
    if (input.authorId !== undefined) {
      await this.ensureAuthorExists(input.authorId);
    }
    if (input.categoryIds !== undefined) {
      await this.ensureCategoriesExist(input.categoryIds);
    }

    const normalizedInput: UpdateBookInput = {
      ...input,
      ...(input.title === undefined ? {} : { title: input.title.trim() }),
      ...(input.isbn === undefined
        ? {}
        : { isbn: input.isbn.trim().toUpperCase() }),
    };

    const updated = await this.bookRepository.update(
      id,
      normalizedInput,
      (stock) => {
        const totalCopies = input.totalCopies ?? stock.totalCopies;
        const availableCopies =
          stock.availableCopies + (totalCopies - stock.totalCopies);
        if (availableCopies < 0) {
          throw new AppError(
            409,
            'totalCopies cannot be reduced below the number of borrowed copies',
          );
        }
        if (availableCopies > totalCopies) {
          throw new AppError(
            409,
            'availableCopies cannot exceed totalCopies',
          );
        }
        return { totalCopies, availableCopies };
      },
    );
    if (!updated) {
      throw new AppError(404, 'Book not found');
    }
    return updated;
  }

  async delete(id: string, actorUserId: string): Promise<void> {
    assertValid(bookParamsSchema, { id });
    const deleted = await this.bookRepository.delete(id);
    if (!deleted) {
      throw new AppError(404, 'Book not found');
    }
    await this.bookDetailsRepository.deleteByBookId(id);
    await this.activityLogService.record({
      action: 'BOOK_DELETED',
      userId: actorUserId,
      bookId: id,
      meta: {},
    });
  }

  private async ensureReferencesExist(
    authorId: string,
    categoryIds: readonly string[] = [],
  ): Promise<void> {
    await this.ensureAuthorExists(authorId);
    await this.ensureCategoriesExist(categoryIds);
  }

  private async ensureAuthorExists(authorId: string): Promise<void> {
    if (!(await this.authorRepository.findById(authorId))) {
      throw new AppError(404, 'Author not found');
    }
  }

  private async ensureCategoriesExist(
    categoryIds: readonly string[],
  ): Promise<void> {
    const categories = await this.categoryRepository.findByIds(categoryIds);
    if (categories.length !== categoryIds.length) {
      const foundIds = new Set(categories.map((category) => category.id));
      const missingIds = categoryIds.filter((categoryId) => !foundIds.has(categoryId));
      throw new AppError(404, 'One or more categories were not found', {
        missingIds,
      });
    }
  }
}
