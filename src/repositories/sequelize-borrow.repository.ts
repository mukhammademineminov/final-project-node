import { Op, Transaction, type WhereOptions } from 'sequelize';
import { sequelize } from '../config/sequelize';
import { Book } from '../models/sequelize/book';
import { BorrowRecord } from '../models/sequelize/borrow-record';
import { User } from '../models/sequelize/user';
import type {
  BorrowBookStock,
  BorrowListQuery,
  BorrowRecordData,
  CreateBorrowRecordInput,
} from '../types/borrow-record';
import type { PaginatedResult } from '../types/pagination';
import { resolveSortField } from '../utils/query';
import type {
  BorrowRepositoryContract,
  BorrowTransactionContract,
} from './contracts';

const sortFields = {
  borrowedAt: 'borrowedAt',
  dueDate: 'dueDate',
  createdAt: 'createdAt',
} as const;

function toBorrowRecordData(record: BorrowRecord): BorrowRecordData {
  return {
    id: record.id,
    userId: record.userId,
    bookId: record.bookId,
    borrowedAt: record.borrowedAt,
    dueDate: record.dueDate,
    returnedAt: record.returnedAt,
    status: record.status,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function createTransactionRepository(
  transaction: Transaction,
): BorrowTransactionContract {
  return {
    async lockUser(userId: string): Promise<boolean> {
      return Boolean(
        await User.findByPk(userId, {
          transaction,
          lock: transaction.LOCK.UPDATE,
        }),
      );
    },

    async lockBook(bookId: string): Promise<BorrowBookStock | null> {
      const book = await Book.findByPk(bookId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      return book
        ? {
            id: book.id,
            totalCopies: book.totalCopies,
            availableCopies: book.availableCopies,
          }
        : null;
    },

    async hasActiveBorrow(userId: string, bookId: string): Promise<boolean> {
      return Boolean(
        await BorrowRecord.findOne({
          where: { userId, bookId, status: 'active' },
          transaction,
        }),
      );
    },

    async countActiveBorrows(userId: string): Promise<number> {
      return BorrowRecord.count({
        where: { userId, status: 'active' },
        transaction,
      });
    },

    async createBorrowRecord(
      input: CreateBorrowRecordInput,
    ): Promise<BorrowRecordData> {
      const record = await BorrowRecord.create(input, { transaction });
      return toBorrowRecordData(record);
    },

    async findBorrowRecordForUpdate(
      id: string,
    ): Promise<BorrowRecordData | null> {
      const record = await BorrowRecord.findByPk(id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      return record ? toBorrowRecordData(record) : null;
    },

    async updateBookAvailableCopies(
      bookId: string,
      availableCopies: number,
    ): Promise<void> {
      const [updatedCount] = await Book.update(
        { availableCopies },
        { where: { id: bookId }, transaction },
      );
      if (updatedCount !== 1) {
        throw new Error('Locked book could not be updated');
      }
    },

    async markBorrowRecordReturned(
      id: string,
      returnedAt: Date,
    ): Promise<BorrowRecordData> {
      const record = await BorrowRecord.findByPk(id, { transaction });
      if (!record) {
        throw new Error('Locked borrow record could not be reloaded');
      }
      await record.update(
        { returnedAt, status: 'returned' },
        { transaction },
      );
      return toBorrowRecordData(record);
    },
  };
}

export class SequelizeBorrowRepository implements BorrowRepositoryContract {
  transaction<T>(
    work: (transaction: BorrowTransactionContract) => Promise<T>,
  ): Promise<T> {
    return sequelize.transaction((transaction) =>
      work(createTransactionRepository(transaction)),
    );
  }

  async findAll(
    query: BorrowListQuery,
    asOf: Date,
  ): Promise<PaginatedResult<BorrowRecordData>> {
    const conditions: WhereOptions<BorrowRecord>[] = [];
    if (query.status) {
      conditions.push({ status: query.status });
    }
    if (query.userId) {
      conditions.push({ userId: query.userId });
    }
    if (query.bookId) {
      conditions.push({ bookId: query.bookId });
    }
    if (query.overdue === true) {
      conditions.push({
        status: 'active',
        dueDate: { [Op.lt]: asOf },
      });
    } else if (query.overdue === false) {
      conditions.push({
        [Op.or]: [
          { status: 'returned' },
          { dueDate: { [Op.gte]: asOf } },
        ],
      });
    }

    const { rows, count } = await BorrowRecord.findAndCountAll({
      where: conditions.length > 0 ? { [Op.and]: conditions } : {},
      limit: query.limit,
      offset: (query.page - 1) * query.limit,
      order: [
        [
          resolveSortField(sortFields, query.sortBy),
          query.sortOrder === 'asc' ? 'ASC' : 'DESC',
        ],
      ],
    });

    return {
      data: rows.map(toBorrowRecordData),
      page: query.page,
      limit: query.limit,
      total: count,
      totalPages: Math.ceil(count / query.limit),
    };
  }
}
