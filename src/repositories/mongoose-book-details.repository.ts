import { BookDetailsModel } from '../models/mongoose/book-details';
import type {
  AddBookReviewInput,
  BookDetailsRecord,
  BookReview,
  UpsertBookDetailsInput,
} from '../types/book-details';
import type { BookDetailsRepositoryContract } from './contracts';

function toBookDetailsRecord(
  document: {
    bookId: string;
    description: string;
    tags: string[];
    language: string;
    pageCount: number | null;
    publisher: string;
    reviews: readonly BookReview[];
    averageRating: number;
    reviewCount: number;
  },
): BookDetailsRecord {
  return {
    bookId: document.bookId,
    description: document.description,
    tags: [...document.tags],
    language: document.language,
    pageCount: document.pageCount,
    publisher: document.publisher,
    reviews: document.reviews.map((review) => ({
      userId: review.userId,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt,
    })),
    averageRating: document.averageRating,
    reviewCount: document.reviewCount,
  };
}

export class MongooseBookDetailsRepository
  implements BookDetailsRepositoryContract
{
  async findByBookId(bookId: string): Promise<BookDetailsRecord | null> {
    const document = await BookDetailsModel.findOne({ bookId });
    return document ? toBookDetailsRecord(document) : null;
  }

  async upsert(
    bookId: string,
    input: UpsertBookDetailsInput,
  ): Promise<BookDetailsRecord> {
    const document = await BookDetailsModel.findOneAndUpdate(
      { bookId },
      { $set: input, $setOnInsert: { bookId } },
      {
        returnDocument: 'after',
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );
    if (!document) {
      throw new Error('Book details could not be upserted');
    }
    return toBookDetailsRecord(document);
  }

  async upsertReview(
    bookId: string,
    userId: string,
    input: AddBookReviewInput,
  ): Promise<BookDetailsRecord> {
    const document =
      (await BookDetailsModel.findOne({ bookId })) ??
      new BookDetailsModel({ bookId });
    const existingReview = document.reviews.find(
      (review) => review.userId === userId,
    );

    if (existingReview) {
      existingReview.rating = input.rating;
      existingReview.comment = input.comment;
    } else {
      document.reviews.push({
        userId,
        rating: input.rating,
        comment: input.comment,
        createdAt: new Date(),
      });
    }

    await document.save();
    return toBookDetailsRecord(document);
  }

  async findReview(
    bookId: string,
    userId: string,
  ): Promise<BookReview | null> {
    const document = await BookDetailsModel.findOne({ bookId });
    const review = document?.reviews.find((item) => item.userId === userId);
    return review
      ? {
          userId: review.userId,
          rating: review.rating,
          comment: review.comment,
          createdAt: review.createdAt,
        }
      : null;
  }

  async deleteReview(
    bookId: string,
    userId: string,
  ): Promise<BookDetailsRecord | null> {
    const document = await BookDetailsModel.findOne({ bookId });
    if (!document) {
      return null;
    }

    const reviewIndex = document.reviews.findIndex(
      (review) => review.userId === userId,
    );
    if (reviewIndex < 0) {
      return null;
    }

    document.reviews.splice(reviewIndex, 1);
    await document.save();
    return toBookDetailsRecord(document);
  }

  async deleteByBookId(bookId: string): Promise<void> {
    await BookDetailsModel.deleteOne({ bookId });
  }
}
