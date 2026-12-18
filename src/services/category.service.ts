import type { CategoryRepositoryContract } from '../repositories/contracts';
import type { PaginationQuery, PaginatedResult } from '../types/pagination';
import type {
  CategoryRecord,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '../types/category';
import type { CategoryServiceContract } from './contracts';
import { AppError } from '../utils/app-error';
import { assertValid } from '../utils/validation';
import {
  categoryParamsSchema,
  createCategorySchema,
  updateCategorySchema,
} from '../validators/category.validators';

export class CategoryService implements CategoryServiceContract {
  constructor(private readonly categoryRepository: CategoryRepositoryContract) {}

  list(query: PaginationQuery): Promise<PaginatedResult<CategoryRecord>> {
    return this.categoryRepository.findAll(query);
  }

  async getById(id: string): Promise<CategoryRecord> {
    assertValid(categoryParamsSchema, { id });
    const category = await this.categoryRepository.findById(id);
    if (!category) {
      throw new AppError(404, 'Category not found');
    }
    return category;
  }

  async create(input: CreateCategoryInput): Promise<CategoryRecord> {
    assertValid(createCategorySchema, input);
    const normalizedInput = {
      ...input,
      name: input.name.trim(),
    };
    if (
      await this.categoryRepository.findByNameInsensitive(normalizedInput.name)
    ) {
      throw new AppError(409, 'A category with this name already exists');
    }
    return this.categoryRepository.create(normalizedInput);
  }

  async update(
    id: string,
    input: UpdateCategoryInput,
  ): Promise<CategoryRecord> {
    assertValid(categoryParamsSchema, { id });
    assertValid(updateCategorySchema, input);
    const existing = await this.categoryRepository.findById(id);
    if (!existing) {
      throw new AppError(404, 'Category not found');
    }

    const name = input.name?.trim();
    if (name && name.toLowerCase() !== existing.name.toLowerCase()) {
      const duplicate =
        await this.categoryRepository.findByNameInsensitive(name);
      if (duplicate && duplicate.id !== id) {
        throw new AppError(409, 'A category with this name already exists');
      }
    }

    const updated = await this.categoryRepository.update(id, {
      ...input,
      ...(name === undefined ? {} : { name }),
    });
    if (!updated) {
      throw new AppError(404, 'Category not found');
    }
    return updated;
  }

  async delete(id: string): Promise<void> {
    assertValid(categoryParamsSchema, { id });
    if (await this.categoryRepository.hasBooks(id)) {
      throw new AppError(409, 'Category is assigned to one or more books');
    }
    const deleted = await this.categoryRepository.delete(id);
    if (!deleted) {
      throw new AppError(404, 'Category not found');
    }
  }
}
