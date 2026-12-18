import type { ListQuery, PaginatedResult } from '../types/pagination';
import type {
  LoginInput,
  RegisterInput,
  SafeUser,
  UserListQuery,
} from '../types/user';

export type { ListQuery, PaginatedResult } from '../types/pagination';

export interface ServiceContract<TEntity, TCreate, TUpdate> {
  findById(id: string): Promise<TEntity | null>;
  list(query: ListQuery): Promise<PaginatedResult<TEntity>>;
  create(input: TCreate): Promise<TEntity>;
  update(id: string, input: TUpdate): Promise<TEntity | null>;
  delete(id: string): Promise<boolean>;
}

export interface AuthServiceContract {
  register(input: RegisterInput): Promise<SafeUser>;
  login(input: LoginInput): Promise<{ token: string; user: SafeUser }>;
  getCurrentUser(id: string): Promise<SafeUser | null>;
}

export interface UserServiceContract {
  listUsers(query: UserListQuery): Promise<PaginatedResult<SafeUser>>;
  createAdmin(input: RegisterInput): Promise<SafeUser>;
}
