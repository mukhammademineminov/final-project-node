import { Op, Transaction, type TransactionOptions } from 'sequelize';
import { sequelize } from '../../src/config/sequelize';
import { Book } from '../../src/models/sequelize/book';
import { BorrowRecord } from '../../src/models/sequelize/borrow-record';
import { User } from '../../src/models/sequelize/user';
import { SequelizeBorrowRepository } from '../../src/repositories/sequelize-borrow.repository';

const now = new Date('2026-01-10T00:00:00.000Z');
const transaction = new Transaction(sequelize, {});

function fakeTransaction<T>(
  callback: (transaction: Transaction) => PromiseLike<T>,
): Promise<T>;
function fakeTransaction<T>(
  options: TransactionOptions,
  callback: (transaction: Transaction) => PromiseLike<T>,
): Promise<T>;
function fakeTransaction(options?: TransactionOptions): Promise<Transaction>;
function fakeTransaction<T>(
  optionsOrCallback?:
    | TransactionOptions
    | ((transaction: Transaction) => PromiseLike<T>),
  callback?: (transaction: Transaction) => PromiseLike<T>,
): Promise<T | Transaction> {
  const work =
    typeof optionsOrCallback === 'function' ? optionsOrCallback : callback;
  return work
    ? Promise.resolve(work(transaction))
    : Promise.resolve(transaction);
}

function borrowModel(): BorrowRecord {
  return Object.assign(new BorrowRecord(), {
    id: '39a8b817-b95a-4da5-8a27-dc8c42c7e02c',
    userId: '49a8b817-b95a-4da5-8a27-dc8c42c7e02c',
    bookId: '59a8b817-b95a-4da5-8a27-dc8c42c7e02c',
    borrowedAt: now,
    dueDate: new Date('2026-01-24T00:00:00.000Z'),
    returnedAt: null,
    status: 'active' as const,
    createdAt: now,
    updatedAt: now,
  });
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('SequelizeBorrowRepository transactions', () => {
  const repository = new SequelizeBorrowRepository();

  beforeEach(() => {
    jest.spyOn(sequelize, 'transaction').mockImplementation(fakeTransaction);
  });

  it('locks users and books and checks active borrow counts', async () => {
    const user = Object.assign(new User(), { id: 'user-id' });
    const book = Object.assign(new Book(), {
      totalCopies: 4,
      availableCopies: 2,
    });
    jest
      .spyOn(User, 'findByPk')
      .mockResolvedValueOnce(user)
      .mockResolvedValueOnce(null);
    jest
      .spyOn(Book, 'findByPk')
      .mockResolvedValueOnce(book)
      .mockResolvedValueOnce(null);
    jest
      .spyOn(BorrowRecord, 'findOne')
      .mockResolvedValueOnce(borrowModel())
      .mockResolvedValueOnce(null);
    jest.spyOn(BorrowRecord, 'count').mockResolvedValue(2);

    await repository.transaction(async (tx) => {
      await expect(tx.lockUser('user-id')).resolves.toBe(true);
      await expect(tx.lockUser('missing')).resolves.toBe(false);
      await expect(tx.lockBook('book-id')).resolves.toEqual({
        id: book.id,
        totalCopies: 4,
        availableCopies: 2,
      });
      await expect(tx.lockBook('missing')).resolves.toBeNull();
      await expect(tx.hasActiveBorrow('user-id', 'book-id')).resolves.toBe(true);
      await expect(tx.hasActiveBorrow('user-id', 'other')).resolves.toBe(false);
      await expect(tx.countActiveBorrows('user-id')).resolves.toBe(2);
    });
  });

  it('creates records, reloads records for update, and updates stock safely', async () => {
    jest.spyOn(BorrowRecord, 'create').mockResolvedValue(borrowModel());
    jest
      .spyOn(BorrowRecord, 'findByPk')
      .mockResolvedValueOnce(borrowModel())
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(borrowModel())
      .mockResolvedValueOnce(null);
    jest
      .spyOn(Book, 'update')
      .mockResolvedValueOnce([1])
      .mockResolvedValueOnce([0]);

    await repository.transaction(async (tx) => {
      const created = await tx.createBorrowRecord({
        userId: 'user-id',
        bookId: 'book-id',
        borrowedAt: now,
        dueDate: new Date('2026-01-24T00:00:00.000Z'),
        status: 'active',
      });
      expect(created.status).toBe('active');
      await expect(
        tx.findBorrowRecordForUpdate('record-id'),
      ).resolves.toMatchObject({ status: 'active' });
      await expect(tx.findBorrowRecordForUpdate('missing')).resolves.toBeNull();
      await expect(tx.updateBookAvailableCopies('book-id', 1)).resolves.toBeUndefined();
      await expect(
        tx.updateBookAvailableCopies('missing', 0),
      ).rejects.toThrow('Locked book could not be updated');
    });
  });

  it('marks records returned and reports records that cannot be reloaded', async () => {
    const record = borrowModel();
    const update = jest.fn(
      async (values: { returnedAt: Date; status: 'returned' }) => {
        record.setDataValue('returnedAt', values.returnedAt);
        record.setDataValue('status', values.status);
      },
    );
    jest
      .spyOn(BorrowRecord, 'findByPk')
      .mockResolvedValueOnce(Object.assign(record, { update }))
      .mockResolvedValueOnce(null);

    await repository.transaction(async (tx) => {
      await expect(
        tx.markBorrowRecordReturned(record.id, now),
      ).resolves.toMatchObject({ status: 'returned', returnedAt: now });
      expect(update).toHaveBeenCalledWith(
        { returnedAt: now, status: 'returned' },
        { transaction },
      );
      await expect(
        tx.markBorrowRecordReturned('missing', now),
      ).rejects.toThrow('Locked borrow record could not be reloaded');
    });
  });

  it('filters active overdue and non-overdue borrow lists and maps records', async () => {
    const findAndCount = jest
      .spyOn(BorrowRecord, 'findAndCountAll')
      .mockResolvedValue({
        rows: [borrowModel()],
        count: [{ count: 1, userId: 'user-id' }],
      });
    const asOf = new Date('2026-02-01T00:00:00.000Z');
    const overdue = await repository.findAll(
      {
        page: 1,
        limit: 10,
        status: 'active',
        userId: 'user-id',
        bookId: 'book-id',
        overdue: true,
        sortBy: 'dueDate',
        sortOrder: 'desc',
      },
      asOf,
    );
    const notOverdue = await repository.findAll(
      {
        page: 2,
        limit: 5,
        overdue: false,
        sortBy: 'createdAt',
        sortOrder: 'asc',
      },
      asOf,
    );
    const unfiltered = await repository.findAll(
      { page: 1, limit: 20, sortBy: 'borrowedAt', sortOrder: 'asc' },
      asOf,
    );
    expect(overdue.data[0]).toMatchObject({ status: 'active' });
    expect(notOverdue.data).toHaveLength(1);
    expect(unfiltered.data).toHaveLength(1);
    expect(findAndCount).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({ [Op.and]: expect.any(Array) }),
        order: [['dueDate', 'DESC']],
      }),
    );
    expect(findAndCount).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({ [Op.and]: expect.any(Array) }),
        order: [['createdAt', 'ASC']],
      }),
    );
    expect(findAndCount).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({ where: {}, order: [['borrowedAt', 'ASC']] }),
    );
  });
});
