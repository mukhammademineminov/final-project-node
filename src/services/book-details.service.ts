import type {
  BookDetailsRepositoryContract,
  BookRepositoryContract,
} from '../repositories/contracts';
import type {
  ActivityLogServiceContract,
  BookDetailsServiceContract,
} from './contracts';
import type {
  AddBookReviewInput,
  BookDetailsRecord,
  ReviewActor,
  UpsertBookDetailsInput,
} from '../types/book-details';
import { AppError } from '../utils/app-error';
import { assertValid } from '../utils/validation';
import {
  addBookReviewSchema,
  bookDetailsParamsSchema,
  reviewParamsSchema,
  upsertBookDetailsSchema,
} from '../validators/book-details.validators';
import { bookParamsSchema } from '../validators/book.validators';

const emptyDetails = (bookId: string): BookDetailsRecord => ({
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

export class BookDetailsService implements BookDetailsServiceContract {
  constructor(
    private readonly bookRepository: BookRepositoryContract,
    private readonly detailsRepository: BookDetailsRepositoryContract,
    private readonly activityLogService: ActivityLogServiceContract,
  ) {}

  async getDetails(bookId: string): Promise<BookDetailsRecord> {
    assertValid(bookDetailsParamsSchema, { bookId });
    await this.ensureBookExists(bookId);
    return (
      (await this.detailsRepository.findByBookId(bookId)) ??
      emptyDetails(bookId)
    );
  }

  async upsertDetails(
    bookId: string,
    input: UpsertBookDetailsInput,
  ): Promise<BookDetailsRecord> {
    assertValid(bookDetailsParamsSchema, { bookId });
    assertValid(upsertBookDetailsSchema, input);
    await this.ensureBookExists(bookId);
    return this.detailsRepository.upsert(bookId, {
      description: input.description.trim(),
      tags: input.tags.map((tag) => tag.trim()),
      language: input.language.trim(),
      pageCount: input.pageCount,
      publisher: input.publisher.trim(),
    });
  }

  async addReview(
    bookId: string,
    input: AddBookReviewInput,
    userId: string,
  ): Promise<BookDetailsRecord> {
    assertValid(bookDetailsParamsSchema, { bookId });
    assertValid(addBookReviewSchema, input);
    await this.ensureBookExists(bookId);
    const normalizedInput = {
      rating: input.rating,
      comment: input.comment.trim(),
    };
    const details = await this.detailsRepository.upsertReview(
      bookId,
      userId,
      normalizedInput,
    );
    await this.activityLogService.record({
      action: 'REVIEW_ADDED',
      userId,
      bookId,
      meta: { rating: normalizedInput.rating },
    });
    return details;
  }

  async deleteReview(
    bookId: string,
    reviewUserId: string,
    actor: ReviewActor,
  ): Promise<BookDetailsRecord> {
    assertValid(reviewParamsSchema, { bookId, userId: reviewUserId });
    await this.ensureBookExists(bookId);
    const review = await this.detailsRepository.findReview(
      bookId,
      reviewUserId,
    );
    if (!review) {
      throw new AppError(404, 'Review not found');
    }
    if (actor.role !== 'admin' && actor.id !== review.userId) {
      throw new AppError(403, 'Only the review author or an admin can delete it');
    }
    const updated = await this.detailsRepository.deleteReview(
      bookId,
      reviewUserId,
    );
    if (!updated) {
      throw new AppError(404, 'Review not found');
    }
    return updated;
  }

  private async ensureBookExists(bookId: string): Promise<void> {
    assertValid(bookParamsSchema, { id: bookId });
    if (!(await this.bookRepository.findById(bookId))) {
      throw new AppError(404, 'Book not found');
    }
  }
}
