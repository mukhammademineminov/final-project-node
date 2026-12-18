import Joi from 'joi';
import { AppError } from '../utils/app-error';
import { createPaginationQuery } from '../utils/query';

const ISBN_PATTERN = /^(?:\d-?){9}[\dX]$|^(?:\d-?){12}\d$/;
const uuidV4 = Joi.string().guid({ version: ['uuidv4'] });
const currentYear = new Date().getFullYear();

const bookFields = {
  title: Joi.string().trim().min(1).max(255),
  isbn: Joi.string().trim().uppercase().pattern(ISBN_PATTERN),
  publishedYear: Joi.number().integer().min(0).max(currentYear),
  totalCopies: Joi.number().integer().min(0),
  authorId: uuidV4,
  categoryIds: Joi.array().items(uuidV4).unique().max(100),
};

export const createBookSchema = Joi.object({
  ...bookFields,
  title: bookFields.title.required(),
  isbn: bookFields.isbn.required(),
  totalCopies: bookFields.totalCopies.required(),
  authorId: bookFields.authorId.required(),
})
  .unknown(false)
  .required();

export const updateBookSchema = Joi.object(bookFields)
  .min(1)
  .unknown(false)
  .required();

export const bookParamsSchema = Joi.object({
  id: uuidV4.required(),
})
  .unknown(false)
  .required();

const bookListQueryDefinition = createPaginationQuery(
  ['title', 'publishedYear', 'createdAt'],
  'title',
  100,
  {
    authorId: uuidV4,
    categoryId: uuidV4,
    publishedYearFrom: Joi.number().integer().min(0).max(currentYear),
    publishedYearTo: Joi.number().integer().min(0).max(currentYear),
    availableOnly: Joi.boolean().truthy('true').falsy('false'),
  },
);

export const bookListQuery = {
  schema: bookListQueryDefinition.schema,
  parse(input: unknown) {
    const parsed = bookListQueryDefinition.parse(input);
    const filters = parsed.filters ?? {};
    const publishedYearFrom = filters.publishedYearFrom;
    const publishedYearTo = filters.publishedYearTo;

    if (
      typeof publishedYearFrom === 'number' &&
      typeof publishedYearTo === 'number' &&
      publishedYearFrom > publishedYearTo
    ) {
      throw new AppError(
        400,
        'publishedYearFrom must not exceed publishedYearTo',
      );
    }

    return {
      page: parsed.page,
      limit: parsed.limit,
      ...(parsed.search === undefined ? {} : { search: parsed.search }),
      sortBy: parsed.sortBy,
      sortOrder: parsed.sortOrder,
      ...(typeof filters.authorId === 'string'
        ? { authorId: filters.authorId }
        : {}),
      ...(typeof filters.categoryId === 'string'
        ? { categoryId: filters.categoryId }
        : {}),
      ...(typeof publishedYearFrom === 'number'
        ? { publishedYearFrom }
        : {}),
      ...(typeof publishedYearTo === 'number' ? { publishedYearTo } : {}),
      ...(typeof filters.availableOnly === 'boolean'
        ? { availableOnly: filters.availableOnly }
        : {}),
    };
  },
};
