import Joi from 'joi';
import {
  createPaginationQuery,
  resolveSortField,
} from '../../src/utils/query';
import { AppError } from '../../src/utils/app-error';

describe('shared pagination query helper', () => {
  const definition = createPaginationQuery(
    ['name', 'createdAt'],
    'name',
    50,
    { active: Joi.boolean() },
  );

  it('applies defaults, converts values, and retains declared filters', () => {
    const parsed = definition.parse({
      page: '2',
      limit: '10',
      search: ' title ',
      sortBy: 'createdAt',
      sortOrder: 'desc',
      active: 'true',
      unexpected: 'discarded',
    });

    expect(parsed).toEqual({
      page: 2,
      limit: 10,
      search: 'title',
      sortBy: 'createdAt',
      sortOrder: 'desc',
      filters: { active: true },
    });
  });

  it('uses defaults and rejects over-limit and disallowed sort values', () => {
    expect(definition.parse({})).toMatchObject({
      page: 1,
      limit: 20,
      sortBy: 'name',
      sortOrder: 'asc',
    });
    expect(() => definition.parse({ limit: 51 })).toThrow(AppError);
    expect(() => definition.parse({ sortBy: 'password' })).toThrow(AppError);
  });

  it('requires an allowed default sort field and resolves only whitelisted fields', () => {
    expect(() =>
      createPaginationQuery(['name'], 'password'),
    ).toThrow('Default sort field must be an allowed sort field');
    expect(resolveSortField({ name: 'author_name' }, 'name')).toBe('author_name');
    expect(() => resolveSortField({ name: 'author_name' }, 'password')).toThrow(
      AppError,
    );
  });
});
