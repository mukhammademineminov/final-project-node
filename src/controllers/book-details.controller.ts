import type { RequestHandler } from 'express';
import type { ApiSuccess } from '../types/api';
import type {
  AddBookReviewInput,
  BookDetailsRecord,
  UpsertBookDetailsInput,
} from '../types/book-details';
import { AppError } from '../utils/app-error';
import type { BookDetailsServiceContract } from '../services/contracts';

type BookDetailsResponse = ApiSuccess<BookDetailsRecord>;

export class BookDetailsController {
  constructor(
    private readonly bookDetailsService: BookDetailsServiceContract,
  ) {}

  readonly getDetails: RequestHandler<
    { bookId: string },
    BookDetailsResponse
  > = async (req, res, next): Promise<void> => {
    try {
      const details = await this.bookDetailsService.getDetails(
        req.params.bookId,
      );
      res.json({ success: true, data: details });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly upsertDetails: RequestHandler<
    { bookId: string },
    BookDetailsResponse,
    UpsertBookDetailsInput
  > = async (req, res, next): Promise<void> => {
    try {
      const details = await this.bookDetailsService.upsertDetails(
        req.params.bookId,
        req.body,
      );
      res.json({ success: true, data: details });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly addReview: RequestHandler<
    { bookId: string },
    BookDetailsResponse,
    AddBookReviewInput
  > = async (req, res, next): Promise<void> => {
    try {
      if (!req.user) {
        throw new AppError(401, 'Authentication required');
      }
      const details = await this.bookDetailsService.addReview(
        req.params.bookId,
        req.body,
        req.user.id,
      );
      res.status(201).json({ success: true, data: details });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly deleteReview: RequestHandler<
    { bookId: string; userId: string },
    BookDetailsResponse
  > = async (req, res, next): Promise<void> => {
    try {
      if (!req.user) {
        throw new AppError(401, 'Authentication required');
      }
      const details = await this.bookDetailsService.deleteReview(
        req.params.bookId,
        req.params.userId,
        { id: req.user.id, role: req.user.role },
      );
      res.json({ success: true, data: details });
    } catch (error: unknown) {
      next(error);
    }
  };
}
