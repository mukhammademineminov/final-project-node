import type { PaginationQuery } from './pagination';

export type ActivityAction =
  | 'BOOK_CREATED'
  | 'BOOK_DELETED'
  | 'BOOK_BORROWED'
  | 'BOOK_RETURNED'
  | 'REVIEW_ADDED';

export interface ActivityLogRecord {
  id: string;
  action: ActivityAction;
  userId: string;
  bookId: string | null;
  meta: Record<string, unknown>;
  createdAt: Date;
}

export interface CreateActivityLogInput {
  action: ActivityAction;
  userId: string;
  bookId?: string;
  meta: Record<string, unknown>;
}

export interface ActivityLogQuery extends PaginationQuery {
  action?: ActivityAction;
  userId?: string;
}
