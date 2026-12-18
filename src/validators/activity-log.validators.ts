import Joi from 'joi';
import type {
  ActivityAction,
  ActivityLogQuery,
} from '../types/activity-log';
import { AppError } from '../utils/app-error';
import { createPaginationQuery } from '../utils/query';

const actions: readonly ActivityAction[] = [
  'BOOK_CREATED',
  'BOOK_DELETED',
  'BOOK_BORROWED',
  'BOOK_RETURNED',
  'REVIEW_ADDED',
];

function isActivityAction(value: string): value is ActivityAction {
  switch (value) {
    case 'BOOK_CREATED':
    case 'BOOK_DELETED':
    case 'BOOK_BORROWED':
    case 'BOOK_RETURNED':
    case 'REVIEW_ADDED':
      return true;
    default:
      return false;
  }
}

const queryDefinition = createPaginationQuery(
  ['createdAt'],
  'createdAt',
  100,
  {
    action: Joi.string().valid(...actions),
    userId: Joi.string().guid({ version: ['uuidv4'] }),
  },
);
const activityQuerySchema = queryDefinition.schema.keys({
  sortOrder: Joi.string().valid('desc').default('desc'),
});

export const activityLogListQuery = {
  schema: activityQuerySchema,
  parse(input: unknown): ActivityLogQuery {
    const { error, value } = activityQuerySchema.validate(input, {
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

    const parsed = queryDefinition.parse(value);
    const filters = parsed.filters ?? {};
    const action = filters.action;
    return {
      page: parsed.page,
      limit: parsed.limit,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      ...(typeof action === 'string' && isActivityAction(action)
        ? { action }
        : {}),
      ...(typeof filters.userId === 'string'
        ? { userId: filters.userId }
        : {}),
    };
  },
};
