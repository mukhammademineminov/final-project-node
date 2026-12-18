import { BookDetailsService } from '../../src/services/book-details.service';
import type {
  ActivityLogServiceContract,
} from '../../src/services/contracts';
import type {
  BookDetailsRepositoryContract,
  BookRepositoryContract,
} from '../../src/repositories/contracts';
import type {
  BookDetailsRecord,
  BookReview,
} from '../../src/types/book-details';
import type { BookRecord } from '../../src/types/book';
import { AppError } from '../../src/utils/app-error';

const bookId = '39a8b817-b95a-4da5-8a27-dc8c42c7e02c';
const reviewerId = 'e7e5b3e3-b16c-4c64-b3d7-0c1a94ca73f4';
const otherUserId = 'f55eb5a5-65a4-4d3b-9a9d-b7911e2c29e4';
const book: BookRecord = {
  id: bookId,
  title: 'Test book',
  isbn: '9780306406157',
  publishedYear: 2020,
  totalCopies: 2,
  availableCopies: 2,
  authorId: reviewerId,
  author: null,
  categories: [],
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};
const review: BookReview = {
  userId: reviewerId,
  rating: 4,
  comment: 'Good read',
  createdAt: new Date('2026-01-02T00:00:00.000Z'),
};

function detailsRecord(reviews: BookReview[] = []): BookDetailsRecord {
  return {
    bookId,
    description: 'A test description',
    tags: ['fiction'],
    language: 'English',
    pageCount: 240,
    publisher: 'Example Press',
    reviews,
    averageRating:
      reviews.length === 0
        ? 0
        : reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length,
    reviewCount: reviews.length,
  };
}

function createService() {
  const books: jest.Mocked<BookRepositoryContract> = {
    create: jest.fn(),
    findById: jest.fn().mockResolvedValue(book),
    findAll: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const details: jest.Mocked<BookDetailsRepositoryContract> = {
    findByBookId: jest.fn(),
    upsert: jest.fn(),
    upsertReview: jest.fn(),
    findReview: jest.fn(),
    deleteReview: jest.fn(),
    deleteByBookId: jest.fn(),
  };
  const activityLogs: ActivityLogServiceContract = {
    record: jest.fn().mockResolvedValue(undefined),
    list: jest.fn(),
  };
  return {
    service: new BookDetailsService(books, details, activityLogs),
    books,
    details,
    activityLogs,
  };
}

describe('BookDetailsService', () => {
  it('returns empty defaults when a PostgreSQL book has no details document', async () => {
    const { service, details } = createService();
    details.findByBookId.mockResolvedValue(null);

    await expect(service.getDetails(bookId)).resolves.toEqual({
      bookId,
      description: '',
      tags: [],
      language: '',
      pageCount: null,
      publisher: '',
      reviews: [],
      averageRating: 0,
      reviewCount: 0,
    });
  });

  it('rejects details and review requests for a missing PostgreSQL book', async () => {
    const { service, books, details } = createService();
    books.findById.mockResolvedValue(null);

    await expect(service.getDetails(bookId)).rejects.toMatchObject({
      statusCode: 404,
      message: 'Book not found',
    });
    await expect(
      service.addReview(bookId, { rating: 5, comment: 'Great' }, reviewerId),
    ).rejects.toMatchObject({ statusCode: 404, message: 'Book not found' });
    expect(details.upsertReview).not.toHaveBeenCalled();
  });

  it('upserts validated details', async () => {
    const { service, details } = createService();
    const expected = detailsRecord();
    details.upsert.mockResolvedValue(expected);

    await expect(
      service.upsertDetails(bookId, {
        description: 'A test description',
        tags: ['fiction'],
        language: 'English',
        pageCount: 240,
        publisher: 'Example Press',
      }),
    ).resolves.toEqual(expected);
    expect(details.upsert).toHaveBeenCalledWith(
      bookId,
      expect.objectContaining({ pageCount: 240 }),
    );
  });

  it('updates the existing review for a user instead of adding a duplicate', async () => {
    const { service, details, activityLogs } = createService();
    let stored = detailsRecord([review]);
    details.upsertReview.mockImplementation(async (_id, userId, input) => {
      const existing = stored.reviews.find((item) => item.userId === userId);
      if (existing) {
        existing.rating = input.rating;
        existing.comment = input.comment;
      } else {
        stored.reviews.push({
          userId,
          ...input,
          createdAt: new Date('2026-01-03T00:00:00.000Z'),
        });
      }
      stored = detailsRecord(stored.reviews);
      return stored;
    });

    await service.addReview(
      bookId,
      { rating: 2, comment: 'Changed my mind' },
      reviewerId,
    );
    const updated = await service.addReview(
      bookId,
      { rating: 5, comment: 'Actually excellent' },
      reviewerId,
    );

    expect(details.upsertReview).toHaveBeenCalledTimes(2);
    expect(updated.reviews).toHaveLength(1);
    expect(updated.reviews[0]).toMatchObject({
      userId: reviewerId,
      rating: 5,
      comment: 'Actually excellent',
    });
    expect(updated.averageRating).toBe(5);
    expect(updated.reviewCount).toBe(1);
    expect(activityLogs.record).toHaveBeenCalledTimes(2);
  });

  it('rejects a rating outside the supported range before repository access', async () => {
    const { service, details } = createService();

    await expect(
      service.addReview(bookId, { rating: 6, comment: 'Too high' }, reviewerId),
    ).rejects.toBeInstanceOf(AppError);
    expect(details.upsertReview).not.toHaveBeenCalled();
  });

  it('allows the review author to delete their review and denies another user', async () => {
    const { service, details } = createService();
    details.findReview.mockResolvedValue(review);
    details.deleteReview.mockResolvedValue(detailsRecord());

    await expect(
      service.deleteReview(bookId, reviewerId, {
        id: otherUserId,
        role: 'user',
      }),
    ).rejects.toMatchObject({
      statusCode: 403,
      message: 'Only the review author or an admin can delete it',
    });
    expect(details.deleteReview).not.toHaveBeenCalled();

    await expect(
      service.deleteReview(bookId, reviewerId, {
        id: reviewerId,
        role: 'user',
      }),
    ).resolves.toMatchObject({ reviewCount: 0, reviews: [] });
    expect(details.deleteReview).toHaveBeenCalledWith(bookId, reviewerId);
  });
});
