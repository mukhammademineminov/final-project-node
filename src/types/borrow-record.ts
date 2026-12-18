import type { UserRole } from './user';

export type BorrowStatus = 'active' | 'returned';

export interface BorrowRecordData {
  id: string;
  userId: string;
  bookId: string;
  borrowedAt: Date;
  dueDate: Date;
  returnedAt: Date | null;
  status: BorrowStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface BorrowRecordView extends BorrowRecordData {
  overdue: boolean;
}

export interface CreateBorrowRecordInput {
  userId: string;
  bookId: string;
  borrowedAt: Date;
  dueDate: Date;
  status: 'active';
}

export interface BorrowBookStock {
  id: string;
  totalCopies: number;
  availableCopies: number;
}

export interface BorrowListQuery {
  page: number;
  limit: number;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  status?: BorrowStatus;
  userId?: string;
  bookId?: string;
  overdue?: boolean;
}

export interface BorrowActor {
  id: string;
  role: UserRole;
}
