import { BookService } from '../../src/services/book.service';
import type {
  AuthorRepositoryContract,
  BookDetailsRepositoryContract,
  BookRepositoryContract,
  CategoryRepositoryContract,
} from '../../src/repositories/contracts';
import type { ActivityLogServiceContract } from '../../src/services/contracts';
import type { BookRecord } from '../../src/types/book';
import { AppError } from '../../src/utils/app-error';

const authorId = '39a8b817-b95a-4da5-8a27-dc8c42c7e02c';
const categoryIds = [
  'e7e5b3e3-b16c-4c64-b3d7-0c1a94ca73f4',
  'f55eb5a5-65a4-4d3b-9a9d-b7911e2c29e4',
];
const book: BookRecord = {
  id: 'b6d2fb81-a5cd-4cd7-964f-453bb12780fa',
  title: 'The Example Book',
  isbn: '978-0-306-40615-7',
  publishedYear: 2020,
  totalCopies: 3,
  availableCopies: 3,
  authorId,
  author: null,
  categories: [],
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

function createRepositories() {
  const books: jest.Mocked<BookRepositoryContract> = {
    create: jest.fn(),
    findById: jest.fn(),
    findAll: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const authors: jest.Mocked<AuthorRepositoryContract> = {
    create: jest.fn(),
    findById: jest.fn(),
    findAll: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    hasBooks: jest.fn(),
  };
  const categories: jest.Mocked<CategoryRepositoryContract> = {
    create: jest.fn(),
    findById: jest.fn(),
    findByNameInsensitive: jest.fn(),
    findByIds: jest.fn(),
    findAll: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    hasBooks: jest.fn(),
  };
  const details: jest.Mocked<BookDetailsRepositoryContract> = {
    findByBookId: jest.fn(),
    upsert: jest.fn(),
    upsertReview: jest.fn(),
    findReview: jest.fn(),
    deleteReview: jest.fn(),
    deleteByBookId: jest.fn(),
  };
  const activityLogs: jest.Mocked<ActivityLogServiceContract> = {
    record: jest.fn(),
    list: jest.fn(),
  };

  return { books, authors, categories, details, activityLogs };
}

describe('BookService', () => {
  it('creates a book with available copies initialized to total copies', async () => {
    const repositories = createRepositories();
    repositories.authors.findById.mockResolvedValue({
      id: authorId,
      name: 'Author',
      bio: null,
      nationality: null,
      birthYear: null,
      createdAt: book.createdAt,
      updatedAt: book.updatedAt,
    });
    repositories.categories.findByIds.mockResolvedValue(
      categoryIds.map((id) => ({
        id,
        name: `Category ${id}`,
        description: null,
        createdAt: book.createdAt,
        updatedAt: book.updatedAt,
      })),
    );
    repositories.books.create.mockResolvedValue(book);
    const service = new BookService(
      repositories.books,
      repositories.authors,
      repositories.categories,
      repositories.details,
      repositories.activityLogs,
    );

    await expect(
      service.create({
        title: ' The Example Book ',
        isbn: '978-0-306-40615-7',
        totalCopies: 3,
        authorId,
        categoryIds,
      },
      authorId),
    ).resolves.toEqual(book);
    expect(repositories.books.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'The Example Book',
        totalCopies: 3,
        availableCopies: 3,
        authorId,
        categoryIds,
      }),
    );
  });

  it('returns 404 when the requested author is missing', async () => {
    const repositories = createRepositories();
    repositories.authors.findById.mockResolvedValue(null);
    const service = new BookService(
      repositories.books,
      repositories.authors,
      repositories.categories,
      repositories.details,
      repositories.activityLogs,
    );

    await expect(
      service.create({
        title: 'The Example Book',
        isbn: '9780306406157',
        totalCopies: 1,
        authorId,
      },
      authorId),
    ).rejects.toMatchObject({ statusCode: 404, message: 'Author not found' });
    expect(repositories.books.create).not.toHaveBeenCalled();
  });

  it('returns 404 when any requested category is missing', async () => {
    const repositories = createRepositories();
    repositories.authors.findById.mockResolvedValue({
      id: authorId,
      name: 'Author',
      bio: null,
      nationality: null,
      birthYear: null,
      createdAt: book.createdAt,
      updatedAt: book.updatedAt,
    });
    repositories.categories.findByIds.mockResolvedValue([]);
    const service = new BookService(
      repositories.books,
      repositories.authors,
      repositories.categories,
      repositories.details,
      repositories.activityLogs,
    );

    await expect(
      service.create({
        title: 'The Example Book',
        isbn: '9780306406157',
        totalCopies: 1,
        authorId,
        categoryIds,
      },
      authorId),
    ).rejects.toMatchObject({
      statusCode: 404,
      message: 'One or more categories were not found',
    });
    expect(repositories.books.create).not.toHaveBeenCalled();
  });

  it('rejects an invalid ISBN before repository access', async () => {
    const repositories = createRepositories();
    const service = new BookService(
      repositories.books,
      repositories.authors,
      repositories.categories,
      repositories.details,
      repositories.activityLogs,
    );

    await expect(
      service.create({
        title: 'The Example Book',
        isbn: 'not-an-isbn',
        totalCopies: 1,
        authorId,
      },
      authorId),
    ).rejects.toBeInstanceOf(AppError);
    expect(repositories.books.create).not.toHaveBeenCalled();
  });

  it('adjusts available copies when total copies increase', async () => {
    const repositories = createRepositories();
    repositories.books.findById.mockResolvedValue({
      ...book,
      totalCopies: 4,
      availableCopies: 2,
    });
    repositories.books.update.mockImplementation(
      async (_id, _input, resolveStock) => ({
        ...book,
        ...resolveStock({ totalCopies: 4, availableCopies: 2 }),
      }),
    );
    const service = new BookService(
      repositories.books,
      repositories.authors,
      repositories.categories,
      repositories.details,
      repositories.activityLogs,
    );

    await expect(
      service.update(book.id, { totalCopies: 6 }),
    ).resolves.toMatchObject({ totalCopies: 6, availableCopies: 4 });
  });

  it('rejects reducing total copies below currently borrowed copies', async () => {
    const repositories = createRepositories();
    repositories.books.findById.mockResolvedValue({
      ...book,
      totalCopies: 4,
      availableCopies: 1,
    });
    repositories.books.update.mockImplementation(
      async (_id, _input, resolveStock) => ({
        ...book,
        ...resolveStock({ totalCopies: 4, availableCopies: 1 }),
      }),
    );
    const service = new BookService(
      repositories.books,
      repositories.authors,
      repositories.categories,
      repositories.details,
      repositories.activityLogs,
    );

    await expect(
      service.update(book.id, { totalCopies: 2 }),
    ).rejects.toMatchObject({
      statusCode: 409,
      message:
        'totalCopies cannot be reduced below the number of borrowed copies',
    });
  });
});
