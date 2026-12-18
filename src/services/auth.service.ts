import { compare, hash } from 'bcrypt';
import { sign, type SignOptions } from 'jsonwebtoken';
import { randomBytes } from 'node:crypto';
import type { UserRepositoryContract } from '../repositories/contracts';
import type { AuthServiceContract } from './contracts';
import type {
  LoginInput,
  RegisterInput,
  SafeUser,
  UserRecord,
} from '../types/user';
import { AppError } from '../utils/app-error';
import { toSafeUser } from '../utils/user-mapper';

export class AuthService implements AuthServiceContract {
  private readonly dummyPasswordHash: Promise<string>;

  constructor(
    private readonly userRepository: UserRepositoryContract,
    private readonly jwtSecret: string,
    private readonly jwtExpiresIn: string,
    private readonly bcryptSaltRounds: number,
  ) {
    this.dummyPasswordHash = hash(
      randomBytes(32).toString('hex'),
      this.bcryptSaltRounds,
    );
  }

  async register(input: RegisterInput): Promise<SafeUser> {
    const email = input.email.trim().toLowerCase();
    if (await this.userRepository.findByEmail(email)) {
      throw new AppError(409, 'An account with this email already exists');
    }

    const passwordHash = await hash(input.password, this.bcryptSaltRounds);
    const user = await this.userRepository.create({
      name: input.name.trim(),
      email,
      passwordHash,
      role: 'user',
    });

    return toSafeUser(user);
  }

  async login(input: LoginInput): Promise<{
    token: string;
    user: SafeUser;
  }> {
    const user = await this.userRepository.findByEmail(
      input.email.trim().toLowerCase(),
    );
    const passwordHash = user
      ? user.passwordHash
      : await this.dummyPasswordHash;
    const passwordMatches = await compare(input.password, passwordHash);
    if (!user || !passwordMatches) {
      throw new AppError(401, 'Invalid email or password');
    }

    return {
      token: sign(
        { role: user.role },
        this.jwtSecret,
        {
          subject: user.id,
          expiresIn: this.jwtExpiresIn as SignOptions['expiresIn'],
        },
      ),
      user: toSafeUser(user),
    };
  }

  async getCurrentUser(id: string): Promise<SafeUser | null> {
    const user: UserRecord | null = await this.userRepository.findById(id);
    return user ? toSafeUser(user) : null;
  }
}
