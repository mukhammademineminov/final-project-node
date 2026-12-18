import { col, fn, Op, where } from 'sequelize';
import { Category } from '../models/sequelize/category';
import { BookCategory } from '../models/sequelize/book-category';
import type { PaginationQuery, PaginatedResult } from '../types/pagination';
import type {
  CategoryRecord,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '../types/category';
import type { CategoryRepositoryContract } from './contracts';
import { resolveSortField } from '../utils/query';

const sortFields = {
  name: 'name',
  createdAt: 'createdAt',
} as const;

function toCategoryRecord(category: Category): CategoryRecord {
  return {
    id: category.id,
    name: category.name,
    description: category.description,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  };
}

export class SequelizeCategoryRepository implements CategoryRepositoryContract {
  async create(input: CreateCategoryInput): Promise<CategoryRecord> {
    const category = await Category.create(input);
    return toCategoryRecord(category);
  }

  async findById(id: string): Promise<CategoryRecord | null> {
    const category = await Category.findByPk(id);
    return category ? toCategoryRecord(category) : null;
  }

  async findByNameInsensitive(name: string): Promise<CategoryRecord | null> {
    const category = await Category.findOne({
      where: where(fn('lower', col('name')), name.trim().toLowerCase()),
    });
    return category ? toCategoryRecord(category) : null;
  }

  async findByIds(ids: readonly string[]): Promise<CategoryRecord[]> {
    if (ids.length === 0) {
      return [];
    }
    const categories = await Category.findAll({
      where: { id: { [Op.in]: [...ids] } },
    });
    return categories.map(toCategoryRecord);
  }

  async findAll(
    query: PaginationQuery,
  ): Promise<PaginatedResult<CategoryRecord>> {
    const { rows, count } = await Category.findAndCountAll({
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
      data: rows.map(toCategoryRecord),
      page: query.page,
      limit: query.limit,
      total: count,
      totalPages: Math.ceil(count / query.limit),
    };
  }

  async update(
    id: string,
    input: UpdateCategoryInput,
  ): Promise<CategoryRecord | null> {
    const category = await Category.findByPk(id);
    if (!category) {
      return null;
    }
    await category.update(input);
    return toCategoryRecord(category);
  }

  async delete(id: string): Promise<boolean> {
    const deletedCount = await Category.destroy({ where: { id } });
    return deletedCount > 0;
  }

  async hasBooks(id: string): Promise<boolean> {
    return (await BookCategory.count({ where: { categoryId: id } })) > 0;
  }
}
