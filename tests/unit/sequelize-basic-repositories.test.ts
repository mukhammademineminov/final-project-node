import { Author } from '../../src/models/sequelize/author';
import { Book } from '../../src/models/sequelize/book';
import { BookCategory } from '../../src/models/sequelize/book-category';
import { Category } from '../../src/models/sequelize/category';
import { User } from '../../src/models/sequelize/user';
import { SequelizeAuthorRepository } from '../../src/repositories/sequelize-author.repository';
import { SequelizeCategoryRepository } from '../../src/repositories/sequelize-category.repository';
import { SequelizeUserRepository } from '../../src/repositories/sequelize-user.repository';

const now = new Date('2026-01-01T00:00:00.000Z');

function authorModel(): Author {
  return Object.assign(new Author(), {
    id: '39a8b817-b95a-4da5-8a27-dc8c42c7e02c',
    name: 'Repository Author',
    bio: null,
    nationality: 'Example',
    birthYear: 1980,
    createdAt: now,
    updatedAt: now,
  });
}

function categoryModel(): Category {
  return Object.assign(new Category(), {
    id: '49a8b817-b95a-4da5-8a27-dc8c42c7e02c',
    name: 'Repository Category',
    description: 'Description',
    createdAt: now,
    updatedAt: now,
  });
}

function userModel(): User {
  return Object.assign(new User(), {
    id: '59a8b817-b95a-4da5-8a27-dc8c42c7e02c',
    name: 'Repository User',
    email: 'user@example.com',
    passwordHash: 'secret-hash',
    role: 'user' as const,
    createdAt: now,
    updatedAt: now,
  });
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('SequelizeAuthorRepository', () => {
  const repository = new SequelizeAuthorRepository();

  it('creates and reads authors, including a missing id', async () => {
    jest.spyOn(Author, 'create').mockResolvedValue(authorModel());
    jest.spyOn(Author, 'findByPk')
      .mockResolvedValueOnce(authorModel())
      .mockResolvedValueOnce(null);

    await expect(repository.create({ name: 'Repository Author' })).resolves.toMatchObject({
      name: 'Repository Author',
      nationality: 'Example',
    });
    await expect(repository.findById('author-id')).resolves.toMatchObject({
      name: 'Repository Author',
    });
    await expect(repository.findById('missing')).resolves.toBeNull();
  });

  it('searches and paginates authors with both sort directions', async () => {
    const findAndCount = jest
      .spyOn(Author, 'findAndCountAll')
      .mockResolvedValue({
        rows: [authorModel()],
        count: [{ count: 1, name: 'Repository Author' }],
      });
    const first = await repository.findAll({
      page: 1,
      limit: 10,
      search: 'Repository',
      sortBy: 'name',
      sortOrder: 'asc',
    });
    const second = await repository.findAll({
      page: 2,
      limit: 5,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });
    expect(first.data).toHaveLength(1);
    expect(second).toMatchObject({ page: 2, limit: 5 });
    expect(findAndCount).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: { name: expect.anything() },
        order: [['name', 'ASC']],
      }),
    );
    expect(findAndCount).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ order: [['createdAt', 'DESC']] }),
    );
  });

  it('updates, deletes, and checks book usage', async () => {
    const update = jest.fn().mockResolvedValue(undefined);
    jest
      .spyOn(Author, 'findByPk')
      .mockResolvedValueOnce(Object.assign(authorModel(), { update }))
      .mockResolvedValueOnce(null);
    const destroy = jest.spyOn(Author, 'destroy')
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0);
    jest.spyOn(Book, 'count').mockResolvedValueOnce(1).mockResolvedValueOnce(0);

    await expect(
      repository.update('id', { nationality: 'Updated' }),
    ).resolves.toMatchObject({ nationality: 'Example' });
    await expect(repository.update('missing', {})).resolves.toBeNull();
    expect(update).toHaveBeenCalledWith({ nationality: 'Updated' });
    await expect(repository.delete('id')).resolves.toBe(true);
    await expect(repository.delete('missing')).resolves.toBe(false);
    await expect(repository.hasBooks('id')).resolves.toBe(true);
    await expect(repository.hasBooks('missing')).resolves.toBe(false);
    expect(destroy).toHaveBeenCalledTimes(2);
  });
});

describe('SequelizeCategoryRepository', () => {
  const repository = new SequelizeCategoryRepository();

  it('creates, finds by id and normalized name, and handles empty or populated id sets', async () => {
    jest.spyOn(Category, 'create').mockResolvedValue(categoryModel());
    jest
      .spyOn(Category, 'findByPk')
      .mockResolvedValueOnce(categoryModel())
      .mockResolvedValueOnce(null);
    jest.spyOn(Category, 'findOne').mockResolvedValue(categoryModel());
    const findAll = jest
      .spyOn(Category, 'findAll')
      .mockResolvedValue([categoryModel()]);

    await expect(repository.create({ name: 'Repository Category' })).resolves.toMatchObject({
      name: 'Repository Category',
    });
    await expect(repository.findById('id')).resolves.toMatchObject({
      name: 'Repository Category',
    });
    await expect(repository.findById('missing')).resolves.toBeNull();
    await expect(
      repository.findByNameInsensitive('  REPOSITORY CATEGORY '),
    ).resolves.toMatchObject({ name: 'Repository Category' });
    await expect(repository.findByIds([])).resolves.toEqual([]);
    await expect(repository.findByIds(['category-id'])).resolves.toHaveLength(1);
    expect(findAll).toHaveBeenCalledWith({
      where: expect.objectContaining({ id: expect.anything() }),
    });
  });

  it('searches, sorts, updates, deletes, and checks linked books', async () => {
    const findAndCount = jest
      .spyOn(Category, 'findAndCountAll')
      .mockResolvedValue({
        rows: [categoryModel()],
        count: [{ count: 1, name: 'Repository Category' }],
      });
    const update = jest.fn().mockResolvedValue(undefined);
    jest
      .spyOn(Category, 'findByPk')
      .mockResolvedValueOnce(Object.assign(categoryModel(), { update }))
      .mockResolvedValueOnce(null);
    jest.spyOn(Category, 'destroy').mockResolvedValueOnce(1).mockResolvedValueOnce(0);
    jest
      .spyOn(BookCategory, 'count')
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0);

    await expect(
      repository.findAll({
        page: 1,
        limit: 10,
        search: 'Repository',
        sortBy: 'name',
        sortOrder: 'asc',
      }),
    ).resolves.toMatchObject({ data: [{ name: 'Repository Category' }] });
    await repository.findAll({
      page: 2,
      limit: 5,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });
    expect(findAndCount).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: { name: expect.anything() },
        order: [['name', 'ASC']],
      }),
    );
    expect(findAndCount).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ order: [['createdAt', 'DESC']] }),
    );
    await expect(
      repository.update('id', { description: 'Updated' }),
    ).resolves.toMatchObject({ description: 'Description' });
    await expect(repository.update('missing', {})).resolves.toBeNull();
    expect(update).toHaveBeenCalledWith({ description: 'Updated' });
    await expect(repository.delete('id')).resolves.toBe(true);
    await expect(repository.delete('missing')).resolves.toBe(false);
    await expect(repository.hasBooks('id')).resolves.toBe(true);
    await expect(repository.hasBooks('missing')).resolves.toBe(false);
  });
});

describe('SequelizeUserRepository', () => {
  const repository = new SequelizeUserRepository();

  it('normalizes new and lookup email addresses and handles missing users', async () => {
    const create = jest.spyOn(User, 'create').mockResolvedValue(userModel());
    jest
      .spyOn(User, 'findOne')
      .mockResolvedValueOnce(userModel())
      .mockResolvedValueOnce(null);
    jest
      .spyOn(User, 'findByPk')
      .mockResolvedValueOnce(userModel())
      .mockResolvedValueOnce(null);

    await repository.create({
      name: 'Repository User',
      email: ' USER@EXAMPLE.COM ',
      passwordHash: 'hash',
      role: 'user',
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'user@example.com' }),
    );
    await expect(repository.findByEmail(' USER@EXAMPLE.COM ')).resolves.toMatchObject({
      email: 'user@example.com',
    });
    await expect(repository.findByEmail('missing@example.com')).resolves.toBeNull();
    await expect(repository.findById('id')).resolves.toMatchObject({
      passwordHash: 'secret-hash',
    });
    await expect(repository.findById('missing')).resolves.toBeNull();
  });

  it('returns a paginated user list', async () => {
    jest
      .spyOn(User, 'findAndCountAll')
      .mockResolvedValue({
        rows: [userModel()],
        count: [{ count: 1, name: 'Repository User' }],
      });
    await expect(repository.findAll({ page: 2, limit: 5 })).resolves.toMatchObject({
      page: 2,
      limit: 5,
      data: [{ email: 'user@example.com' }],
    });
  });
});
