import { Op, Transaction, type TransactionOptions } from 'sequelize';
import { sequelize } from '../../src/config/sequelize';
import { Author } from '../../src/models/sequelize/author';
import { Book } from '../../src/models/sequelize/book';
import { BookCategory } from '../../src/models/sequelize/book-category';
import { Category } from '../../src/models/sequelize/category';
import { SequelizeBookRepository } from '../../src/repositories/sequelize-book.repository';
import type { BookRecord } from '../../src/types/book';

const now = new Date('2026-01-01T00:00:00.000Z');

function authorModel(): Author {
  return Object.assign(new Author(), {
    name: 'Book Repository Author',
    bio: null,
    nationality: null,
    birthYear: null,
    createdAt: now,
    updatedAt: now,
  });
}

function categoryModel(): Category {
  return Object.assign(new Category(), {
    name: 'Book Repository Category',
    description: null,
    createdAt: now,
    updatedAt: now,
  });
}

function bookModel(): Book {
  return Object.assign(new Book(), {
    id: '39a8b817-b95a-4da5-8a27-dc8c42c7e02c',
    title: 'Repository Book',
    isbn: '9780306406157',
    publishedYear: 2020,
    totalCopies: 3,
    availableCopies: 3,
    authorId: '49a8b817-b95a-4da5-8a27-dc8c42c7e02c',
    author: authorModel(),
    categories: [categoryModel()],
    createdAt: now,
    updatedAt: now,
  });
}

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

function mockTransaction(): jest.SpyInstance {
  return jest
    .spyOn(sequelize, 'transaction')
    .mockImplementation(fakeTransaction);
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('SequelizeBookRepository', () => {
  const repository = new SequelizeBookRepository();

  it('creates books with optional category links and reloads relations', async () => {
    mockTransaction();
    const book = bookModel();
    const create = jest.spyOn(Book, 'create').mockResolvedValue(book);
    jest.spyOn(Book, 'findByPk').mockResolvedValue(book);
    const bulkCreate = jest
      .spyOn(BookCategory, 'bulkCreate')
      .mockResolvedValue([]);

    const created = await repository.create({
      title: 'Repository Book',
      isbn: '9780306406157',
      publishedYear: 2020,
      totalCopies: 3,
      availableCopies: 3,
      authorId: book.authorId,
      categoryIds: ['59a8b817-b95a-4da5-8a27-dc8c42c7e02c'],
    });
    expect(created).toMatchObject({
      title: 'Repository Book',
      author: { name: 'Book Repository Author' },
      categories: [{ name: 'Book Repository Category' }],
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Repository Book' }),
      expect.objectContaining({ transaction: expect.any(Transaction) }),
    );
    expect(bulkCreate).toHaveBeenCalledWith(
      [
        {
          bookId: book.id,
          categoryId: '59a8b817-b95a-4da5-8a27-dc8c42c7e02c',
        },
      ],
      expect.objectContaining({ transaction: expect.any(Transaction) }),
    );

    const noCategories = new SequelizeBookRepository();
    const noCategoryTransaction = mockTransaction();
    jest.spyOn(Book, 'create').mockResolvedValue(book);
    jest.spyOn(Book, 'findByPk').mockResolvedValue(book);
    const noLinks = await noCategories.create({
      title: 'No Categories',
      isbn: '9780306406158',
      totalCopies: 1,
      availableCopies: 1,
      authorId: book.authorId,
    });
    expect(noLinks.categories).toHaveLength(1);
    expect(noCategoryTransaction).toBeDefined();
  });

  it('returns a missing book and searches with and without filters', async () => {
    jest.spyOn(Book, 'findByPk').mockResolvedValueOnce(null).mockResolvedValue(bookModel());
    await expect(repository.findById('missing')).resolves.toBeNull();
    await expect(repository.findById('id')).resolves.toMatchObject({
      title: 'Repository Book',
    });

    const matchingAuthor = authorModel();
    const matchingLink = Object.assign(new BookCategory(), {
      bookId: 'book-id',
    });
    const authorFind = jest
      .spyOn(Author, 'findAll')
      .mockResolvedValue([matchingAuthor]);
    const linkFind = jest
      .spyOn(BookCategory, 'findAll')
      .mockResolvedValue([matchingLink]);
    const findAndCount = jest
      .spyOn(Book, 'findAndCountAll')
      .mockResolvedValue({ rows: [bookModel()], count: [] });

    const filtered = await repository.findAll({
      page: 1,
      limit: 10,
      authorId: 'author-id',
      categoryId: 'category-id',
      publishedYearFrom: 2018,
      publishedYearTo: 2022,
      availableOnly: true,
      search: 'Repository',
      sortBy: 'publishedYear',
      sortOrder: 'desc',
    });
    const unfiltered = await repository.findAll({
      page: 1,
      limit: 20,
      sortBy: 'title',
      sortOrder: 'asc',
    });
    expect(filtered.data).toHaveLength(1);
    expect(unfiltered.data).toHaveLength(1);
    expect(authorFind).toHaveBeenCalledWith(
      expect.objectContaining({ attributes: ['id'] }),
    );
    expect(linkFind).toHaveBeenCalledWith(
      expect.objectContaining({ attributes: ['bookId'] }),
    );
    expect(findAndCount).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({ [Op.and]: expect.any(Array) }),
        order: [['publishedYear', 'DESC']],
      }),
    );
    expect(findAndCount).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ where: {}, order: [['title', 'ASC']] }),
    );
  });

  it('updates stock and category links, handles missing books, and deletes link rows', async () => {
    mockTransaction();
    const book = bookModel();
    const update = jest.fn().mockResolvedValue(undefined);
    jest
      .spyOn(Book, 'findByPk')
      .mockResolvedValueOnce(Object.assign(book, { update }))
      .mockResolvedValueOnce(book)
      .mockResolvedValueOnce(null);
    const destroyLinks = jest
      .spyOn(BookCategory, 'destroy')
      .mockResolvedValue(1);
    const bulkCreate = jest
      .spyOn(BookCategory, 'bulkCreate')
      .mockResolvedValue([]);
    const resolveStock = jest.fn().mockReturnValue({
      totalCopies: 4,
      availableCopies: 4,
    });
    const updated = await repository.update(
      book.id,
      {
        title: 'Updated Book',
        categoryIds: ['category-id'],
      },
      resolveStock,
    );
    expect(updated).toMatchObject({ title: 'Repository Book' });
    expect(resolveStock).toHaveBeenCalledWith({
      totalCopies: 3,
      availableCopies: 3,
    });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Updated Book',
        totalCopies: 4,
        availableCopies: 4,
      }),
      expect.objectContaining({ transaction: expect.any(Transaction) }),
    );
    expect(destroyLinks).toHaveBeenCalled();
    expect(bulkCreate).toHaveBeenCalled();

    await expect(
      repository.update(
        book.id,
        { categoryIds: [] },
        () => ({ totalCopies: 3, availableCopies: 3 }),
      ),
    ).resolves.toBeNull();
  });

  it('removes category links when deleting books and reports missing records', async () => {
    mockTransaction();
    const book = bookModel();
    const destroy = jest.fn().mockResolvedValue(undefined);
    jest
      .spyOn(Book, 'findByPk')
      .mockResolvedValueOnce(Object.assign(book, { destroy }))
      .mockResolvedValueOnce(null);
    const deleteLinks = jest
      .spyOn(BookCategory, 'destroy')
      .mockResolvedValue(1);

    await expect(repository.delete(book.id)).resolves.toBe(true);
    await expect(repository.delete('missing')).resolves.toBe(false);
    expect(deleteLinks).toHaveBeenCalledWith(
      expect.objectContaining({ where: { bookId: book.id } }),
    );
    expect(destroy).toHaveBeenCalled();
  });
});
