import Joi from 'joi';
import type { BorrowListQuery, BorrowStatus } from '../types/borrow-record';
import { createPaginationQuery } from '../utils/query';

const uuidV4 = Joi.string().guid({ version: ['uuidv4'] });
const statusSchema = Joi.string().valid('active', 'returned');

function isBorrowStatus(value: string): value is BorrowStatus {
  return value === 'active' || value === 'returned';
}

export const borrowParamsSchema = Joi.object({
  id: uuidV4.required(),
})
  .unknown(false)
  .required();

export const borrowBookParamsSchema = Joi.object({
  bookId: uuidV4.required(),
})
  .unknown(false)
  .required();

const myBorrowListQueryDefinition = createPaginationQuery(
  ['borrowedAt', 'dueDate', 'createdAt'],
  'borrowedAt',
  100,
  { status: statusSchema },
);

const adminBorrowListQueryDefinition = createPaginationQuery(
  ['borrowedAt', 'dueDate', 'createdAt'],
  'borrowedAt',
  100,
  {
    status: statusSchema,
    userId: uuidV4,
    bookId: uuidV4,
    overdue: Joi.boolean().truthy('true').falsy('false'),
  },
);

function parseBorrowQuery(
  input: unknown,
  definition: typeof myBorrowListQueryDefinition,
): BorrowListQuery {
  const parsed = definition.parse(input);
  const filters = parsed.filters ?? {};
  return {
    page: parsed.page,
    limit: parsed.limit,
    sortBy: parsed.sortBy,
    sortOrder: parsed.sortOrder,
    ...(typeof filters.status === 'string' && isBorrowStatus(filters.status)
      ? { status: filters.status }
      : {}),
    ...(typeof filters.userId === 'string' ? { userId: filters.userId } : {}),
    ...(typeof filters.bookId === 'string' ? { bookId: filters.bookId } : {}),
    ...(typeof filters.overdue === 'boolean'
      ? { overdue: filters.overdue }
      : {}),
  };
}

export const myBorrowListQuery = {
  schema: myBorrowListQueryDefinition.schema,
  parse(input: unknown) {
    return parseBorrowQuery(input, myBorrowListQueryDefinition);
  },
};

export const adminBorrowListQuery = {
  schema: adminBorrowListQueryDefinition.schema,
  parse(input: unknown) {
    return parseBorrowQuery(input, adminBorrowListQueryDefinition);
  },
};
