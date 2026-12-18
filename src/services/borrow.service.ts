import type { BorrowRepositoryContract } from '../repositories/contracts';
import type {
  BorrowActor,
  BorrowListQuery,
  BorrowRecordData,
  BorrowRecordView,
} from '../types/borrow-record';
import type { PaginatedResult } from '../types/pagination';
import type { BorrowServiceContract } from './contracts';
import type { ActivityLogServiceContract } from './contracts';
import { AppError } from '../utils/app-error';
import { assertValid } from '../utils/validation';
import { bookParamsSchema } from '../validators/book.validators';
import { borrowParamsSchema } from '../validators/borrow.validators';

export class BorrowService implements BorrowServiceContract {
  constructor(
    private readonly borrowRepository: BorrowRepositoryContract,
    private readonly borrowDays: number,
    private readonly activityLogService: ActivityLogServiceContract,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async borrow(userId: string, bookId: string): Promise<BorrowRecordView> {
    assertValid(bookParamsSchema, { id: bookId });

    const record = await this.borrowRepository.transaction(async (transaction) => {
      if (!(await transaction.lockUser(userId))) {
        throw new AppError(404, 'User not found');
      }

      const book = await transaction.lockBook(bookId);
      if (!book) {
        throw new AppError(404, 'Book not found');
      }
      if (book.availableCopies <= 0) {
        throw new AppError(409, 'No copies are currently available');
      }
      if (await transaction.hasActiveBorrow(userId, bookId)) {
        throw new AppError(409, 'You already have an active borrow for this book');
      }
      if ((await transaction.countActiveBorrows(userId)) >= 3) {
        throw new AppError(409, 'You cannot have more than 3 active borrows');
      }

      const borrowedAt = this.now();
      const dueDate = new Date(
        borrowedAt.getTime() + this.borrowDays * 24 * 60 * 60 * 1000,
      );
      await transaction.updateBookAvailableCopies(
        bookId,
        book.availableCopies - 1,
      );
      const record = await transaction.createBorrowRecord({
        userId,
        bookId,
        borrowedAt,
        dueDate,
        status: 'active',
      });

      return this.toView(record, borrowedAt);
    });
    await this.activityLogService.record({
      action: 'BOOK_BORROWED',
      userId,
      bookId,
      meta: { borrowRecordId: record.id },
    });
    return record;
  }

  async returnBorrow(
    borrowRecordId: string,
    actor: BorrowActor,
  ): Promise<BorrowRecordView> {
    assertValid(borrowParamsSchema, { id: borrowRecordId });

    const returned = await this.borrowRepository.transaction(async (transaction) => {
      const record =
        await transaction.findBorrowRecordForUpdate(borrowRecordId);
      if (!record) {
        throw new AppError(404, 'Borrow record not found');
      }
      if (record.userId !== actor.id && actor.role !== 'admin') {
        throw new AppError(403, 'Only the borrower or an admin can return this book');
      }
      if (record.status === 'returned') {
        throw new AppError(409, 'This borrow record has already been returned');
      }

      const book = await transaction.lockBook(record.bookId);
      if (!book) {
        throw new AppError(404, 'Book not found');
      }
      if (book.availableCopies >= book.totalCopies) {
        throw new AppError(409, 'Returning this book would exceed total copies');
      }

      const returnedAt = this.now();
      await transaction.updateBookAvailableCopies(
        record.bookId,
        book.availableCopies + 1,
      );
      const returned = await transaction.markBorrowRecordReturned(
        borrowRecordId,
        returnedAt,
      );
      return this.toView(returned, returnedAt);
    });
    await this.activityLogService.record({
      action: 'BOOK_RETURNED',
      userId: actor.id,
      bookId: returned.bookId,
      meta: { borrowRecordId: returned.id },
    });
    return returned;
  }

  async listMine(
    userId: string,
    query: BorrowListQuery,
  ): Promise<PaginatedResult<BorrowRecordView>> {
    return this.list({ ...query, userId });
  }

  async listAll(
    query: BorrowListQuery,
  ): Promise<PaginatedResult<BorrowRecordView>> {
    return this.list(query);
  }

  private async list(
    query: BorrowListQuery,
  ): Promise<PaginatedResult<BorrowRecordView>> {
    const asOf = this.now();
    const result = await this.borrowRepository.findAll(query, asOf);
    return {
      ...result,
      data: result.data.map((record) => this.toView(record, asOf)),
    };
  }

  private toView(record: BorrowRecordData, asOf: Date): BorrowRecordView {
    return {
      ...record,
      overdue: record.status === 'active' && record.dueDate.getTime() < asOf.getTime(),
    };
  }
}
