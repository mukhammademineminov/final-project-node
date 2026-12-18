import { ActivityLogModel } from '../../src/models/mongoose/activity-log';
import { BookDetailsModel } from '../../src/models/mongoose/book-details';
import { MongooseActivityLogRepository } from '../../src/repositories/mongoose-activity-log.repository';
import { MongooseBookDetailsRepository } from '../../src/repositories/mongoose-book-details.repository';

const bookId = '39a8b817-b95a-4da5-8a27-dc8c42c7e02c';
const firstUserId = '49a8b817-b95a-4da5-8a27-dc8c42c7e02c';
const secondUserId = '59a8b817-b95a-4da5-8a27-dc8c42c7e02c';
const now = new Date('2026-01-01T00:00:00.000Z');

function detailsDocument(reviews = [
  {
    userId: firstUserId,
    rating: 5,
    comment: 'Initial review',
    createdAt: now,
  },
]): InstanceType<typeof BookDetailsModel> {
  return new BookDetailsModel({
    bookId,
    description: 'Details',
    tags: ['api'],
    language: 'en',
    pageCount: 100,
    publisher: 'Example Press',
    reviews,
  });
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Mongoose schema validation and review aggregation', () => {
  it('validates book details and calculates review aggregates before validation', async () => {
    const document = detailsDocument([
      {
        userId: firstUserId,
        rating: 4,
        comment: 'Four stars',
        createdAt: now,
      },
      {
        userId: secondUserId,
        rating: 2,
        comment: 'Two stars',
        createdAt: now,
      },
    ]);
    await document.validate();
    expect(document.reviewCount).toBe(2);
    expect(document.averageRating).toBe(3);

    const invalid = new BookDetailsModel({
      bookId: 'not-a-uuid',
      tags: ['same', 'same'],
      pageCount: 0,
      reviews: [
        {
          userId: 'invalid-user-id',
          rating: 6,
          comment: '',
          createdAt: now,
        },
      ],
    });
    await expect(invalid.validate()).rejects.toHaveProperty('name', 'ValidationError');
    expect(invalid.reviewCount).toBe(1);
    expect(invalid.averageRating).toBe(6);
  });

  it('validates activity action, UUIDs, and object metadata', async () => {
    const valid = new ActivityLogModel({
      action: 'BOOK_CREATED',
      userId: firstUserId,
      bookId,
      meta: { source: 'test' },
    });
    await expect(valid.validate()).resolves.toBeUndefined();

    const invalid = new ActivityLogModel({
      action: 'UNKNOWN_ACTION',
      userId: 'not-a-uuid',
      meta: [],
    });
    await expect(invalid.validate()).rejects.toHaveProperty(
      'name',
      'ValidationError',
    );
  });
});

describe('MongooseBookDetailsRepository', () => {
  const repository = new MongooseBookDetailsRepository();

  it('finds details, maps absent details, and upserts mapped values', async () => {
    const document = detailsDocument();
    const findQuery = BookDetailsModel.findOne({ bookId });
    jest.spyOn(findQuery, 'exec').mockResolvedValue(document);
    jest.spyOn(BookDetailsModel, 'findOne').mockReturnValue(findQuery);
    await expect(repository.findByBookId(bookId)).resolves.toMatchObject({
      bookId,
      reviews: [{ userId: firstUserId, rating: 5 }],
    });

    const emptyQuery = BookDetailsModel.findOne({ bookId });
    jest.spyOn(emptyQuery, 'exec').mockResolvedValue(null);
    jest.spyOn(BookDetailsModel, 'findOne').mockReturnValue(emptyQuery);
    await expect(repository.findByBookId(bookId)).resolves.toBeNull();

    const upsertQuery = BookDetailsModel.findOneAndUpdate(
      { bookId },
      {},
      {},
    );
    jest.spyOn(upsertQuery, 'exec').mockResolvedValue(document);
    jest
      .spyOn(BookDetailsModel, 'findOneAndUpdate')
      .mockReturnValue(upsertQuery);
    await expect(
      repository.upsert(bookId, {
        description: 'Updated',
        tags: ['updated'],
        language: 'en',
        pageCount: 120,
        publisher: 'Updated Press',
      }),
    ).resolves.toMatchObject({ description: 'Details', tags: ['api'] });
  });

  it('inserts or updates one review per user and looks up/deletes reviews', async () => {
    const existing = detailsDocument();
    jest.spyOn(existing, 'save').mockResolvedValue(existing);
    jest
      .spyOn(BookDetailsModel.prototype, 'save')
      .mockImplementation(async function (
        this: InstanceType<typeof BookDetailsModel>,
      ) {
        return this;
      });
    const existingQuery = BookDetailsModel.findOne({ bookId });
    jest.spyOn(existingQuery, 'exec').mockResolvedValue(existing);
    jest.spyOn(BookDetailsModel, 'findOne').mockReturnValue(existingQuery);

    const updated = await repository.upsertReview(bookId, firstUserId, {
      rating: 3,
      comment: 'Updated review',
    });
    expect(updated.reviews).toHaveLength(1);
    expect(updated.reviews[0]).toMatchObject({
      rating: 3,
      comment: 'Updated review',
    });

    const missingQuery = BookDetailsModel.findOne({ bookId });
    jest.spyOn(missingQuery, 'exec').mockResolvedValue(null);
    jest.spyOn(BookDetailsModel, 'findOne').mockReturnValue(missingQuery);
    const newReview = await repository.upsertReview(bookId, secondUserId, {
      rating: 4,
      comment: 'New review',
    });
    expect(newReview.reviews).toHaveLength(1);
    expect(newReview.reviews[0].userId).toBe(secondUserId);

    const reviewQuery = BookDetailsModel.findOne({ bookId });
    jest.spyOn(reviewQuery, 'exec').mockResolvedValue(existing);
    jest.spyOn(BookDetailsModel, 'findOne').mockReturnValue(reviewQuery);
    await expect(
      repository.findReview(bookId, firstUserId),
    ).resolves.toMatchObject({ userId: firstUserId });
    await expect(repository.findReview(bookId, secondUserId)).resolves.toBeNull();

    const deleteQuery = BookDetailsModel.findOne({ bookId });
    jest.spyOn(deleteQuery, 'exec').mockResolvedValue(existing);
    jest.spyOn(BookDetailsModel, 'findOne').mockReturnValue(deleteQuery);
    jest.spyOn(existing, 'save').mockResolvedValue(existing);
    await expect(
      repository.deleteReview(bookId, firstUserId),
    ).resolves.toMatchObject({ reviewCount: 0 });

    const noDocumentQuery = BookDetailsModel.findOne({ bookId });
    jest.spyOn(noDocumentQuery, 'exec').mockResolvedValue(null);
    jest.spyOn(BookDetailsModel, 'findOne').mockReturnValue(noDocumentQuery);
    await expect(
      repository.deleteReview(bookId, firstUserId),
    ).resolves.toBeNull();
  });

  it('throws when an upsert cannot be reloaded and deletes details by book ID', async () => {
    const missingQuery = BookDetailsModel.findOneAndUpdate(
      { bookId },
      {},
      {},
    );
    jest.spyOn(missingQuery, 'exec').mockResolvedValue(null);
    jest
      .spyOn(BookDetailsModel, 'findOneAndUpdate')
      .mockReturnValue(missingQuery);
    await expect(
      repository.upsert(bookId, {
        description: '',
        tags: [],
        language: '',
        pageCount: 1,
        publisher: '',
      }),
    ).rejects.toThrow('Book details could not be upserted');

    const deleteQuery = BookDetailsModel.deleteOne({ bookId });
    jest.spyOn(deleteQuery, 'exec').mockResolvedValue({
      acknowledged: true,
      deletedCount: 1,
    });
    jest.spyOn(BookDetailsModel, 'deleteOne').mockReturnValue(deleteQuery);
    await expect(repository.deleteByBookId(bookId)).resolves.toBeUndefined();
  });
});

describe('MongooseActivityLogRepository', () => {
  const repository = new MongooseActivityLogRepository();

  it('creates logs and paginates filtered or unfiltered log queries', async () => {
    const create = jest
      .spyOn(ActivityLogModel, 'create')
      .mockResolvedValue([new ActivityLogModel({
        action: 'BOOK_CREATED',
        userId: firstUserId,
        bookId,
        meta: {},
      })]);
    await expect(
      repository.create({
        action: 'BOOK_CREATED',
        userId: firstUserId,
        bookId,
        meta: {},
      }),
    ).resolves.toBeUndefined();
    expect(create).toHaveBeenCalled();

    const document = new ActivityLogModel({
      action: 'BOOK_CREATED',
      userId: firstUserId,
      bookId,
      meta: { source: 'test' },
      createdAt: now,
    });
    const logId = document._id.toString();
    const findQuery = ActivityLogModel.find({});
    jest.spyOn(findQuery, 'sort').mockReturnValue(findQuery);
    jest.spyOn(findQuery, 'skip').mockReturnValue(findQuery);
    jest.spyOn(findQuery, 'limit').mockReturnValue(findQuery);
    jest.spyOn(findQuery, 'exec').mockResolvedValue([document]);
    jest.spyOn(ActivityLogModel, 'find').mockReturnValue(findQuery);
    const countQuery = ActivityLogModel.countDocuments({});
    jest.spyOn(countQuery, 'exec').mockResolvedValue(1);
    jest
      .spyOn(ActivityLogModel, 'countDocuments')
      .mockReturnValue(countQuery);

    const result = await repository.findAll({
      page: 1,
      limit: 10,
      action: 'BOOK_CREATED',
      userId: firstUserId,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });
    expect(result).toMatchObject({
      total: 1,
      data: [
        {
          id: logId,
          action: 'BOOK_CREATED',
          bookId,
          meta: { source: 'test' },
        },
      ],
    });
  });
});
