import { CategoryService } from '../../src/services/category.service';
import type { CategoryRepositoryContract } from '../../src/repositories/contracts';
import type { CategoryRecord } from '../../src/types/category';
import { AppError } from '../../src/utils/app-error';

const category: CategoryRecord = {
  id: 'e7e5b3e3-b16c-4c64-b3d7-0c1a94ca73f4',
  name: 'History',
  description: null,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

function createRepository(): jest.Mocked<CategoryRepositoryContract> {
  return {
    create: jest.fn(),
    findById: jest.fn(),
    findByNameInsensitive: jest.fn(),
    findByIds: jest.fn(),
    findAll: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    hasBooks: jest.fn(),
  };
}

describe('CategoryService', () => {
  it('creates a category after checking names case-insensitively', async () => {
    const repository = createRepository();
    repository.findByNameInsensitive.mockResolvedValue(null);
    repository.create.mockResolvedValue(category);
    const service = new CategoryService(repository);

    await expect(service.create({ name: ' History ' })).resolves.toEqual(
      category,
    );
    expect(repository.findByNameInsensitive).toHaveBeenCalledWith('History');
    expect(repository.create).toHaveBeenCalledWith({ name: 'History' });
  });

  it('rejects a duplicate category name regardless of case', async () => {
    const repository = createRepository();
    repository.findByNameInsensitive.mockResolvedValue(category);
    const service = new CategoryService(repository);

    await expect(service.create({ name: 'hIsToRy' })).rejects.toMatchObject({
      statusCode: 409,
      message: 'A category with this name already exists',
    });
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('returns 404 when a category does not exist', async () => {
    const repository = createRepository();
    repository.findById.mockResolvedValue(null);
    const service = new CategoryService(repository);

    await expect(service.getById(category.id)).rejects.toMatchObject({
      statusCode: 404,
      message: 'Category not found',
    });
  });

  it('rejects invalid category input before repository access', async () => {
    const repository = createRepository();
    const service = new CategoryService(repository);

    await expect(
      service.create({ name: ' ' }),
    ).rejects.toBeInstanceOf(AppError);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('rejects deleting a category used by books', async () => {
    const repository = createRepository();
    repository.hasBooks.mockResolvedValue(true);
    const service = new CategoryService(repository);

    await expect(service.delete(category.id)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Category is assigned to one or more books',
    });
    expect(repository.delete).not.toHaveBeenCalled();
  });
});
