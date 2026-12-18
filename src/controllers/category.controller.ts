import type { RequestHandler } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import type { ParsedQs } from 'qs';
import type { CategoryServiceContract } from '../services/contracts';
import type { ApiSuccess } from '../types/api';
import type { PaginatedResult } from '../types/pagination';
import type {
  CategoryRecord,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '../types/category';
import { categoryListQuery } from '../validators/category.validators';

type CategoryListResponse = ApiSuccess<PaginatedResult<CategoryRecord>>;
type CategoryResponse = ApiSuccess<CategoryRecord>;
type DeleteResponse = ApiSuccess<{ deleted: true }>;

export class CategoryController {
  constructor(private readonly categoryService: CategoryServiceContract) {}

  readonly list: RequestHandler<
    ParamsDictionary,
    CategoryListResponse,
    unknown,
    ParsedQs
  > = async (req, res, next): Promise<void> => {
    try {
      const query = categoryListQuery.parse(req.query);
      const result = await this.categoryService.list(query);
      res.json({ success: true, data: result });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly getById: RequestHandler<
    ParamsDictionary,
    CategoryResponse
  > = async (req, res, next): Promise<void> => {
    try {
      const category = await this.categoryService.getById(req.params.id);
      res.json({ success: true, data: category });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly create: RequestHandler<
    ParamsDictionary,
    CategoryResponse,
    CreateCategoryInput
  > = async (req, res, next): Promise<void> => {
    try {
      const category = await this.categoryService.create(req.body);
      res.status(201).json({ success: true, data: category });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly update: RequestHandler<
    ParamsDictionary,
    CategoryResponse,
    UpdateCategoryInput
  > = async (req, res, next): Promise<void> => {
    try {
      const category = await this.categoryService.update(
        req.params.id,
        req.body,
      );
      res.json({ success: true, data: category });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly delete: RequestHandler<
    ParamsDictionary,
    DeleteResponse
  > = async (req, res, next): Promise<void> => {
    try {
      await this.categoryService.delete(req.params.id);
      res.json({ success: true, data: { deleted: true } });
    } catch (error: unknown) {
      next(error);
    }
  };
}
