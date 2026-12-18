import Joi from 'joi';
import { AppError } from './app-error';
import type { PaginationQuery } from '../types/pagination';

export interface PaginationQueryDefinition {
  schema: Joi.ObjectSchema;
  parse(input: unknown): PaginationQuery;
}

export function resolveSortField(
  fields: Readonly<Record<string, string>>,
  field: string,
): string {
  const resolvedField = fields[field];
  if (!resolvedField) {
    throw new AppError(400, 'Invalid sort field');
  }
  return resolvedField;
}

export function createPaginationQuery(
  sortableFields: readonly string[],
  defaultSortBy: string,
  maxLimit = 100,
  extraFields: Readonly<Record<string, Joi.Schema>> = {},
): PaginationQueryDefinition {
  const allowedFields = [...sortableFields];
  if (!allowedFields.includes(defaultSortBy)) {
    throw new Error('Default sort field must be an allowed sort field');
  }

  const schema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(maxLimit).default(20),
    search: Joi.string().trim().min(1).max(200).optional(),
    sortBy: Joi.string()
      .valid(...allowedFields)
      .default(defaultSortBy),
    sortOrder: Joi.string().valid('asc', 'desc').default('asc'),
    ...extraFields,
  });

  return {
    schema,
    parse(input: unknown): PaginationQuery {
      const { error, value } = schema.validate(input, {
        abortEarly: false,
        convert: true,
        stripUnknown: true,
      });
      if (error) {
        throw new AppError(
          400,
          'Request validation failed',
          error.details.map((item) => ({
            message: item.message,
            path: item.path.map(String),
          })),
        );
      }

      const filters: Record<string, boolean | number | string> = {};
      for (const key of Object.keys(extraFields)) {
        const filterValue: unknown = value[key];
        if (
          typeof filterValue === 'boolean' ||
          typeof filterValue === 'number' ||
          typeof filterValue === 'string'
        ) {
          filters[key] = filterValue;
        }
      }

      return {
        page: value.page as number,
        limit: value.limit as number,
        ...(typeof value.search === 'string' ? { search: value.search } : {}),
        sortBy: value.sortBy as string,
        sortOrder: value.sortOrder as 'asc' | 'desc',
        ...(Object.keys(filters).length > 0 ? { filters } : {}),
      };
    },
  };
}
