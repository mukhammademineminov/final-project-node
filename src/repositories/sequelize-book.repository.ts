import {
  Op,
  Transaction,
  type WhereOptions,
} from 'sequelize';
import { sequelize } from '../config/sequelize';
import { Author } from '../models/sequelize/author';
import { Book } from '../models/sequelize/book';
import { BookCategory } from '../models/sequelize/book-category';
import { Category } from '../models/sequelize/category';
import type { AuthorRecord } from '../types/author';
import type { BookListQuery, BookRecord, CreateBookRecordInput, ResolveBookStock, UpdateBookInput } from '../types/book';
import type { CategoryRecord } from '../types/category';
import type { PaginatedResult } from '../types/pagination';
import { resolveSortField } from '../utils/query';
import type { BookRepositoryContract } from './contracts';

const sortFields = {
  title: 'title',
  publishedYear: 'publishedYear',
  createdAt: 'createdAt',
} as const;

function toAuthorRecord(author: Author): AuthorRecord {
  return {
    id: author.id,
    name: author.name,
    bio: author.bio,
    nationality: author.nationality,
    birthYear: author.birthYear,
    createdAt: author.createdAt,
    updatedAt: author.updatedAt,
  };
}

function toCategoryRecord(category: Category): CategoryRecord {
  return {
    id: category.id,
    name: category.name,
    description: category.description,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  };
}

function toBookRecord(book: Book): BookRecord {
  return {
    id: book.id,
    title: book.title,
    isbn: book.isbn,
    publishedYear: book.publishedYear,
    totalCopies: book.totalCopies,
    availableCopies: book.availableCopies,
    authorId: book.authorId,
    author: book.author ? toAuthorRecord(book.author) : null,
    categories: (book.categories ?? []).map(toCategoryRecord),
    createdAt: book.createdAt,
    updatedAt: book.updatedAt,
  };
}

async function findBookWithRelations(
  id: string,
  transaction?: Transaction,
): Promise<Book | null> {
  return Book.findByPk(id, {
    ...(transaction ? { transaction } : {}),
    include: [
      { model: Author, as: 'author' },
      { model: Category, as: 'categories', through: { attributes: [] } },
    ],
  });
}

export class SequelizeBookRepository implements BookRepositoryContract {
  async create(input: CreateBookRecordInput): Promise<BookRecord> {
    return sequelize.transaction(async (transaction) => {
      const { categoryIds = [], ...bookInput } = input;
      const book = await Book.create(bookInput, { transaction });
      if (categoryIds.length > 0) {
        await BookCategory.bulkCreate(
          categoryIds.map((categoryId) => ({
            bookId: book.id,
            categoryId,
          })),
          { transaction },
        );
      }

      const created = await findBookWithRelations(book.id, transaction);
      if (!created) {
        throw new Error('Created book could not be reloaded');
      }
      return toBookRecord(created);
    });
  }

  async findById(id: string): Promise<BookRecord | null> {
    const book = await findBookWithRelations(id);
    return book ? toBookRecord(book) : null;
  }

  async findAll(
    query: BookListQuery,
  ): Promise<PaginatedResult<BookRecord>> {
    const conditions: WhereOptions<Book>[] = [];

    if (query.authorId) {
      conditions.push({ authorId: query.authorId });
    }
    if (query.publishedYearFrom !== undefined) {
      conditions.push({
        publishedYear: { [Op.gte]: query.publishedYearFrom },
      });
    }
    if (query.publishedYearTo !== undefined) {
      conditions.push({
        publishedYear: { [Op.lte]: query.publishedYearTo },
      });
    }
    if (query.availableOnly) {
      conditions.push({ availableCopies: { [Op.gt]: 0 } });
    }
    if (query.search) {
      const pattern = `%${query.search}%`;
      const matchingAuthors = await Author.findAll({
        attributes: ['id'],
        where: { name: { [Op.iLike]: pattern } },
      });
      conditions.push({
        [Op.or]: [
          { title: { [Op.iLike]: pattern } },
          { authorId: { [Op.in]: matchingAuthors.map((author) => author.id) } },
        ],
      });
    }
    if (query.categoryId) {
      const matchingLinks = await BookCategory.findAll({
        attributes: ['bookId'],
        where: { categoryId: query.categoryId },
      });
      conditions.push({
        id: { [Op.in]: matchingLinks.map((link) => link.bookId) },
      });
    }

    const { rows, count } = await Book.findAndCountAll({
      where: conditions.length > 0 ? { [Op.and]: conditions } : {},
      include: [
        { model: Author, as: 'author' },
        { model: Category, as: 'categories', through: { attributes: [] } },
      ],
      limit: query.limit,
      offset: (query.page - 1) * query.limit,
      order: [
        [
          resolveSortField(sortFields, query.sortBy),
          query.sortOrder === 'asc' ? 'ASC' : 'DESC',
        ],
      ],
      distinct: true,
      col: 'id',
    });

    return {
      data: rows.map(toBookRecord),
      page: query.page,
      limit: query.limit,
      total: count,
      totalPages: Math.ceil(count / query.limit),
    };
  }

  async update(
    id: string,
    input: UpdateBookInput,
    resolveStock: ResolveBookStock,
  ): Promise<BookRecord | null> {
    return sequelize.transaction(async (transaction) => {
      const book = await Book.findByPk(id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!book) {
        return null;
      }

      const stock = resolveStock({
        totalCopies: book.totalCopies,
        availableCopies: book.availableCopies,
      });

      const { categoryIds, ...bookInput } = input;
      await book.update(
        {
          ...bookInput,
          totalCopies: stock.totalCopies,
          availableCopies: stock.availableCopies,
        },
        { transaction },
      );

      if (categoryIds !== undefined) {
        await BookCategory.destroy({ where: { bookId: id }, transaction });
        if (categoryIds.length > 0) {
          await BookCategory.bulkCreate(
            categoryIds.map((categoryId) => ({
              bookId: id,
              categoryId,
            })),
            { transaction },
          );
        }
      }

      const updated = await findBookWithRelations(id, transaction);
      if (!updated) {
        throw new Error('Updated book could not be reloaded');
      }
      return toBookRecord(updated);
    });
  }

  async delete(id: string): Promise<boolean> {
    return sequelize.transaction(async (transaction) => {
      const book = await Book.findByPk(id, { transaction });
      if (!book) {
        return false;
      }
      await BookCategory.destroy({ where: { bookId: id }, transaction });
      await book.destroy({ transaction });
      return true;
    });
  }
}
