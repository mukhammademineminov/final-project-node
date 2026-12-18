import { hash } from 'bcrypt';
import { config } from '../config';
import type { UserRepositoryContract } from '../repositories/contracts';
import type { UserServiceContract } from './contracts';
import type {
  RegisterInput,
  SafeUser,
  UserListQuery,
} from '../types/user';
import { AppError } from '../utils/app-error';
import { toSafeUser } from '../utils/user-mapper';

export class UserService implements UserServiceContract {
  constructor(
    private readonly userRepository: UserRepositoryContract,
    private readonly bcryptSaltRounds: number,
  ) {}

  async listUsers(query: UserListQuery) {
    const result = await this.userRepository.findAll(query);
    return {
      ...result,
      data: result.data.map(toSafeUser),
    };
  }

  async createAdmin(input: RegisterInput): Promise<SafeUser> {
    const email = input.email.trim().toLowerCase();
    if (await this.userRepository.findByEmail(email)) {
      throw new AppError(409, 'An account with this email already exists');
    }

    const passwordHash = await hash(input.password, this.bcryptSaltRounds);
    const user = await this.userRepository.create({
      name: input.name.trim(),
      email,
      passwordHash,
      role: 'admin',
    });

    return toSafeUser(user);
  }
}
