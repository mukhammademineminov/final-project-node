import type { AuthorRepositoryContract } from '../repositories/contracts';
import type { PaginationQuery, PaginatedResult } from '../types/pagination';
import type {
  AuthorRecord,
  CreateAuthorInput,
  UpdateAuthorInput,
} from '../types/author';
import type { AuthorServiceContract } from './contracts';
import { AppError } from '../utils/app-error';
import { assertValid } from '../utils/validation';
import {
  authorParamsSchema,
  createAuthorSchema,
  updateAuthorSchema,
} from '../validators/author.validators';

export class AuthorService implements AuthorServiceContract {
  constructor(private readonly authorRepository: AuthorRepositoryContract) {}

  list(query: PaginationQuery): Promise<PaginatedResult<AuthorRecord>> {
    return this.authorRepository.findAll(query);
  }

  async getById(id: string): Promise<AuthorRecord> {
    assertValid(authorParamsSchema, { id });
    const author = await this.authorRepository.findById(id);
    if (!author) {
      throw new AppError(404, 'Author not found');
    }
    return author;
  }

  async create(input: CreateAuthorInput): Promise<AuthorRecord> {
    assertValid(createAuthorSchema, input);
    const normalizedInput = {
      ...input,
      name: input.name.trim(),
    };
    return this.authorRepository.create(normalizedInput);
  }

  async update(id: string, input: UpdateAuthorInput): Promise<AuthorRecord> {
    assertValid(authorParamsSchema, { id });
    assertValid(updateAuthorSchema, input);
    const updated = await this.authorRepository.update(id, {
      ...input,
      ...(input.name === undefined ? {} : { name: input.name.trim() }),
    });
    if (!updated) {
      throw new AppError(404, 'Author not found');
    }
    return updated;
  }

  async delete(id: string): Promise<void> {
    assertValid(authorParamsSchema, { id });
    if (await this.authorRepository.hasBooks(id)) {
      throw new AppError(409, 'Author is assigned to one or more books');
    }
    const deleted = await this.authorRepository.delete(id);
    if (!deleted) {
      throw new AppError(404, 'Author not found');
    }
  }
}
