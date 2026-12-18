import { compare } from 'bcrypt';
import { UserService } from '../../src/services/user.service';
import type { UserRepositoryContract } from '../../src/repositories/contracts';
import type { UserRecord } from '../../src/types/user';
import { AppError } from '../../src/utils/app-error';

describe('UserService', () => {
  const repository: jest.Mocked<UserRepositoryContract> = {
    create: jest.fn(),
    findByEmail: jest.fn(),
    findById: jest.fn(),
    findAll: jest.fn(),
  };
  const service = new UserService(repository, 4);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates an admin with a normalized email and a bcrypt password hash', async () => {
    repository.findByEmail.mockResolvedValue(null);
    repository.create.mockImplementation(
      async (input): Promise<UserRecord> => ({
        id: '39a8b817-b95a-4da5-8a27-dc8c42c7e02c',
        ...input,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      }),
    );

    const admin = await service.createAdmin({
      name: '  Test Admin ',
      email: ' ADMIN@example.com ',
      password: 'secure-password',
    });

    const storedInput = repository.create.mock.calls[0][0];
    expect(admin).toMatchObject({
      name: 'Test Admin',
      email: 'admin@example.com',
      role: 'admin',
    });
    expect(admin).not.toHaveProperty('passwordHash');
    expect(storedInput.role).toBe('admin');
    expect(await compare('secure-password', storedInput.passwordHash)).toBe(
      true,
    );
  });

  it('rejects duplicate admin emails without creating a user', async () => {
    repository.findByEmail.mockResolvedValue({
      id: '39a8b817-b95a-4da5-8a27-dc8c42c7e02c',
      name: 'Existing',
      email: 'admin@example.com',
      passwordHash: 'hash',
      role: 'admin',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const creation = service.createAdmin({
      name: 'Admin',
      email: 'ADMIN@example.com',
      password: 'secure-password',
    });
    await expect(creation).rejects.toBeInstanceOf(AppError);
    await expect(creation).rejects.toMatchObject({
      statusCode: 409,
      message: 'An account with this email already exists',
    });
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('maps listed repository users to safe users', async () => {
    repository.findAll.mockResolvedValue({
      data: [
        {
          id: '39a8b817-b95a-4da5-8a27-dc8c42c7e02c',
          name: 'Listed User',
          email: 'listed@example.com',
          passwordHash: 'never-return-this',
          role: 'user',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
    });

    const result = await service.listUsers({ page: 1, limit: 20 });
    expect(result.data).toHaveLength(1);
    expect(result.data[0]).not.toHaveProperty('passwordHash');
    expect(result.total).toBe(1);
  });
});
