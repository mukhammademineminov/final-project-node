import { User } from '../models/sequelize/user';
import type { UserRepositoryContract } from './contracts';
import type {
  CreateUserRecordInput,
  UserListQuery,
  UserRecord,
} from '../types/user';
import type { PaginatedResult } from '../types/pagination';

function toUserRecord(user: User): UserRecord {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    passwordHash: user.passwordHash,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export class SequelizeUserRepository implements UserRepositoryContract {
  async create(input: CreateUserRecordInput): Promise<UserRecord> {
    const user = await User.create({
      ...input,
      email: input.email.trim().toLowerCase(),
    });
    return toUserRecord(user);
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    const user = await User.findOne({
      where: { email: email.trim().toLowerCase() },
    });
    return user ? toUserRecord(user) : null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    const user = await User.findByPk(id);
    return user ? toUserRecord(user) : null;
  }

  async findAll(
    query: UserListQuery,
  ): Promise<PaginatedResult<UserRecord>> {
    const { rows, count } = await User.findAndCountAll({
      limit: query.limit,
      offset: (query.page - 1) * query.limit,
      order: [['createdAt', 'DESC']],
    });

    return {
      data: rows.map(toUserRecord),
      page: query.page,
      limit: query.limit,
      total: count,
      totalPages: Math.ceil(count / query.limit),
    };
  }
}
