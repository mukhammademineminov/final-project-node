import { AuthorService } from '../../src/services/author.service';
import type { AuthorRepositoryContract } from '../../src/repositories/contracts';
import type { AuthorRecord } from '../../src/types/author';
import { AppError } from '../../src/utils/app-error';

const author: AuthorRecord = {
  id: '39a8b817-b95a-4da5-8a27-dc8c42c7e02c',
  name: 'Toni Morrison',
  bio: null,
  nationality: null,
  birthYear: null,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

function createRepository(): jest.Mocked<AuthorRepositoryContract> {
  return {
    create: jest.fn(),
    findById: jest.fn(),
    findAll: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    hasBooks: jest.fn(),
  };
}

describe('AuthorService', () => {
  it('creates an author and trims the name', async () => {
    const repository = createRepository();
    repository.create.mockResolvedValue(author);
    const service = new AuthorService(repository);

    await expect(
      service.create({ name: ' Toni Morrison ' }),
    ).resolves.toEqual(author);
    expect(repository.create).toHaveBeenCalledWith({ name: 'Toni Morrison' });
  });

  it('returns 404 when an author does not exist', async () => {
    const repository = createRepository();
    repository.findById.mockResolvedValue(null);
    const service = new AuthorService(repository);

    await expect(service.getById(author.id)).rejects.toMatchObject({
      statusCode: 404,
      message: 'Author not found',
    });
  });

  it('rejects invalid author input before repository access', async () => {
    const repository = createRepository();
    const service = new AuthorService(repository);

    await expect(service.create({ name: ' ' })).rejects.toBeInstanceOf(AppError);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('rejects deleting an author used by books', async () => {
    const repository = createRepository();
    repository.hasBooks.mockResolvedValue(true);
    const service = new AuthorService(repository);

    await expect(service.delete(author.id)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Author is assigned to one or more books',
    });
    expect(repository.delete).not.toHaveBeenCalled();
  });
});
