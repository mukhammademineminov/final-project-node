import { randomUUID } from 'node:crypto';
import { BorrowService } from '../../src/services/borrow.service';
import type {
  BorrowBookStock,
  BorrowRecordData,
} from '../../src/types/borrow-record';
import type {
  BorrowRepositoryContract,
  BorrowTransactionContract,
} from '../../src/repositories/contracts';
import type { ActivityLogServiceContract } from '../../src/services/contracts';

const userId = '39a8b817-b95a-4da5-8a27-dc8c42c7e02c';
const anotherUserId = 'e7e5b3e3-b16c-4c64-b3d7-0c1a94ca73f4';
const bookId = 'b6d2fb81-a5cd-4cd7-964f-453bb12780fa';
const borrowId = 'f55eb5a5-65a4-4d3b-9a9d-b7911e2c29e4';
const fixedNow = new Date('2026-01-01T12:00:00.000Z');

interface FakeState {
  users: Set<string>;
  book: BorrowBookStock | null;
  records: BorrowRecordData[];
}

function makeRecord(
  overrides: Partial<BorrowRecordData> = {},
): BorrowRecordData {
  return {
    id: borrowId,
    userId,
    bookId,
    borrowedAt: fixedNow,
    dueDate: new Date(fixedNow.getTime() + 14 * 24 * 60 * 60 * 1000),
    returnedAt: null,
    status: 'active',
    createdAt: fixedNow,
    updatedAt: fixedNow,
    ...overrides,
  };
}

function cloneState(state: FakeState): FakeState {
  return {
    users: new Set(state.users),
    book: state.book ? { ...state.book } : null,
    records: state.records.map((record) => ({
      ...record,
      borrowedAt: new Date(record.borrowedAt),
      dueDate: new Date(record.dueDate),
      returnedAt: record.returnedAt ? new Date(record.returnedAt) : null,
      createdAt: new Date(record.createdAt),
      updatedAt: new Date(record.updatedAt),
    })),
  };
}

class FakeBorrowTransaction implements BorrowTransactionContract {
  constructor(private readonly state: FakeState) {}

  async lockUser(id: string): Promise<boolean> {
    return this.state.users.has(id);
  }

  async lockBook(id: string): Promise<BorrowBookStock | null> {
    return this.state.book?.id === id ? { ...this.state.book } : null;
  }

  async hasActiveBorrow(id: string, requestedBookId: string): Promise<boolean> {
    return this.state.records.some(
      (record) =>
        record.userId === id &&
        record.bookId === requestedBookId &&
        record.status === 'active',
    );
  }

  async countActiveBorrows(id: string): Promise<number> {
    return this.state.records.filter(
      (record) => record.userId === id && record.status === 'active',
    ).length;
  }

  async createBorrowRecord(input: {
    userId: string;
    bookId: string;
    borrowedAt: Date;
    dueDate: Date;
    status: 'active';
  }): Promise<BorrowRecordData> {
    const record = makeRecord({
      ...input,
      id: randomUUID(),
      returnedAt: null,
      createdAt: input.borrowedAt,
      updatedAt: input.borrowedAt,
    });
    this.state.records.push(record);
    return record;
  }

  async findBorrowRecordForUpdate(
    id: string,
  ): Promise<BorrowRecordData | null> {
    return this.state.records.find((record) => record.id === id) ?? null;
  }

  async updateBookAvailableCopies(
    id: string,
    availableCopies: number,
  ): Promise<void> {
    if (!this.state.book || this.state.book.id !== id) {
      throw new Error('Book missing from fake transaction');
    }
    this.state.book.availableCopies = availableCopies;
  }

  async markBorrowRecordReturned(
    id: string,
    returnedAt: Date,
  ): Promise<BorrowRecordData> {
    const record = this.state.records.find((item) => item.id === id);
    if (!record) {
      throw new Error('Borrow record missing from fake transaction');
    }
    record.status = 'returned';
    record.returnedAt = returnedAt;
    record.updatedAt = returnedAt;
    return record;
  }
}

class FakeBorrowRepository implements BorrowRepositoryContract {
  state: FakeState;

  constructor(book: BorrowBookStock, records: BorrowRecordData[] = []) {
    this.state = {
      users: new Set([userId, anotherUserId]),
      book: { ...book },
      records: records.map((record) => ({ ...record })),
    };
  }

  async transaction<T>(
    work: (transaction: BorrowTransactionContract) => Promise<T>,
  ): Promise<T> {
    const workingState = cloneState(this.state);
    const result = await work(new FakeBorrowTransaction(workingState));
    this.state = workingState;
    return result;
  }

  async findAll() {
    return {
      data: this.state.records,
      page: 1,
      limit: this.state.records.length,
      total: this.state.records.length,
      totalPages: 1,
    };
  }
}

function createService(repository: FakeBorrowRepository): BorrowService {
  const activityLogs: ActivityLogServiceContract = {
    record: jest.fn().mockResolvedValue(undefined),
    list: jest.fn(),
  };
  return new BorrowService(
    repository,
    14,
    activityLogs,
    () => new Date(fixedNow),
  );
}

function createRepository(
  availableCopies = 2,
  records: BorrowRecordData[] = [],
): FakeBorrowRepository {
  return new FakeBorrowRepository(
    { id: bookId, totalCopies: 2, availableCopies },
    records,
  );
}

describe('BorrowService', () => {
  it('borrows a copy and sets the default due date', async () => {
    const repository = createRepository();
    const service = createService(repository);

    const record = await service.borrow(userId, bookId);

    expect(record).toMatchObject({
      userId,
      bookId,
      status: 'active',
      overdue: false,
      dueDate: new Date(fixedNow.getTime() + 14 * 24 * 60 * 60 * 1000),
    });
    expect(repository.state.book?.availableCopies).toBe(1);
    expect(repository.state.records).toHaveLength(1);
  });

  it('rejects borrowing when no copies are available', async () => {
    const repository = createRepository(0);
    const service = createService(repository);

    await expect(service.borrow(userId, bookId)).rejects.toMatchObject({
      statusCode: 409,
      message: 'No copies are currently available',
    });
    expect(repository.state.records).toHaveLength(0);
  });

  it('rejects a duplicate active borrow of the same book', async () => {
    const repository = createRepository(1, [makeRecord()]);
    const service = createService(repository);

    await expect(service.borrow(userId, bookId)).rejects.toMatchObject({
      statusCode: 409,
      message: 'You already have an active borrow for this book',
    });
    expect(repository.state.book?.availableCopies).toBe(1);
  });

  it('rejects a fourth active borrow', async () => {
    const records = [
      makeRecord({ id: randomUUID(), bookId: randomUUID() }),
      makeRecord({ id: randomUUID(), bookId: randomUUID() }),
      makeRecord({ id: randomUUID(), bookId: randomUUID() }),
    ];
    const repository = createRepository(1, records);
    const service = createService(repository);

    await expect(service.borrow(userId, bookId)).rejects.toMatchObject({
      statusCode: 409,
      message: 'You cannot have more than 3 active borrows',
    });
    expect(repository.state.book?.availableCopies).toBe(1);
  });

  it('rejects a return by a non-owner who is not an admin', async () => {
    const repository = createRepository(1, [makeRecord()]);
    const service = createService(repository);

    await expect(
      service.returnBorrow(borrowId, { id: anotherUserId, role: 'user' }),
    ).rejects.toMatchObject({
      statusCode: 403,
      message: 'Only the borrower or an admin can return this book',
    });
    expect(repository.state.book?.availableCopies).toBe(1);
    expect(repository.state.records[0].status).toBe('active');
  });

  it('rejects returning a record that was already returned', async () => {
    const repository = createRepository(
      2,
      [makeRecord({ status: 'returned', returnedAt: fixedNow })],
    );
    const service = createService(repository);

    await expect(
      service.returnBorrow(borrowId, { id: userId, role: 'user' }),
    ).rejects.toMatchObject({
      statusCode: 409,
      message: 'This borrow record has already been returned',
    });
    expect(repository.state.book?.availableCopies).toBe(2);
  });

  it('returns a book and increments available copies in the transaction', async () => {
    const repository = createRepository(1, [makeRecord()]);
    const service = createService(repository);

    const record = await service.returnBorrow(borrowId, {
      id: userId,
      role: 'user',
    });

    expect(record.status).toBe('returned');
    expect(record.returnedAt).toEqual(fixedNow);
    expect(repository.state.book?.availableCopies).toBe(2);
  });
});
