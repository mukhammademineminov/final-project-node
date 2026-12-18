import { hash } from 'bcrypt';
import { AuthService } from '../../src/services/auth.service';
import type { UserRepositoryContract } from '../../src/repositories/contracts';
import type { UserRecord } from '../../src/types/user';
import { AppError } from '../../src/utils/app-error';

describe('AuthService.login', () => {
  const existingUser: UserRecord = {
    id: '39a8b817-b95a-4da5-8a27-dc8c42c7e02c',
    name: 'Existing user',
    email: 'admin@example.com',
    passwordHash: '',
    role: 'admin',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  beforeAll(async () => {
    existingUser.passwordHash = await hash('correct-password', 4);
  });

  it('returns the same generic 401 for an unknown email and a wrong password', async () => {
    const userRepository: jest.Mocked<UserRepositoryContract> = {
      create: jest.fn(),
      findByEmail: jest.fn(),
      findById: jest.fn(),
      findAll: jest.fn(),
    };
    const authService = new AuthService(
      userRepository,
      'test-secret',
      '1h',
      4,
    );

    userRepository.findByEmail.mockResolvedValueOnce(null);
    userRepository.findByEmail.mockResolvedValueOnce(existingUser);

    const unknownEmailError = await authService
      .login({ email: 'unknown@example.com', password: 'wrong-password' })
      .catch((error: unknown) => error);
    const wrongPasswordError = await authService
      .login({ email: existingUser.email, password: 'wrong-password' })
      .catch((error: unknown) => error);

    expect(unknownEmailError).toBeInstanceOf(AppError);
    expect(wrongPasswordError).toBeInstanceOf(AppError);
    expect(unknownEmailError).toMatchObject({
      statusCode: 401,
      message: 'Invalid email or password',
    });
    expect(wrongPasswordError).toMatchObject({
      statusCode: 401,
      message: 'Invalid email or password',
    });
    expect(userRepository.findByEmail).toHaveBeenCalledTimes(2);
  });
});
