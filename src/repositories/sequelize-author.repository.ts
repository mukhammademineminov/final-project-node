import { Op } from 'sequelize';
import { Author } from '../models/sequelize/author';
import { Book } from '../models/sequelize/book';
import type { AuthorRepositoryContract } from './contracts';
import type { PaginationQuery, PaginatedResult } from '../types/pagination';
import type {
  AuthorRecord,
  CreateAuthorInput,
  UpdateAuthorInput,
} from '../types/author';
import { resolveSortField } from '../utils/query';

const sortFields = {
  name: 'name',
  nationality: 'nationality',
  birthYear: 'birthYear',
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

export class SequelizeAuthorRepository implements AuthorRepositoryContract {
  async create(input: CreateAuthorInput): Promise<AuthorRecord> {
    const author = await Author.create(input);
    return toAuthorRecord(author);
  }

  async findById(id: string): Promise<AuthorRecord | null> {
    const author = await Author.findByPk(id);
    return author ? toAuthorRecord(author) : null;
  }

  async findAll(
    query: PaginationQuery,
  ): Promise<PaginatedResult<AuthorRecord>> {
    const { rows, count } = await Author.findAndCountAll({
      ...(query.search
        ? { where: { name: { [Op.iLike]: `%${query.search}%` } } }
        : {}),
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
      data: rows.map(toAuthorRecord),
      page: query.page,
      limit: query.limit,
      total: count,
      totalPages: Math.ceil(count / query.limit),
    };
  }

  async update(
    id: string,
    input: UpdateAuthorInput,
  ): Promise<AuthorRecord | null> {
    const author = await Author.findByPk(id);
    if (!author) {
      return null;
    }
    await author.update(input);
    return toAuthorRecord(author);
  }

  async delete(id: string): Promise<boolean> {
    const deletedCount = await Author.destroy({ where: { id } });
    return deletedCount > 0;
  }

  async hasBooks(id: string): Promise<boolean> {
    return (await Book.count({ where: { authorId: id } })) > 0;
  }
}
