export type UserRole = 'admin' | 'user';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export type AuthenticatedUser = SafeUser;

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface CreateUserRecordInput {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

export interface UserListQuery {
  page: number;
  limit: number;
}
