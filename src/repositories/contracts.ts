import type { ListQuery, PaginatedResult } from '../types/pagination';
import type {
  CreateUserRecordInput,
  UserListQuery,
  UserRecord,
} from '../types/user';

export interface RepositoryContract<TEntity, TCreate, TUpdate> {
  findById(id: string): Promise<TEntity | null>;
  findAll(query: ListQuery): Promise<PaginatedResult<TEntity>>;
  create(input: TCreate): Promise<TEntity>;
  update(id: string, input: TUpdate): Promise<TEntity | null>;
  delete(id: string): Promise<boolean>;
}

export interface UserRepositoryContract {
  create(input: CreateUserRecordInput): Promise<UserRecord>;
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  findAll(query: UserListQuery): Promise<PaginatedResult<UserRecord>>;
}
