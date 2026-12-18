import type { AuthorRecord } from './author';
import type { CategoryRecord } from './category';

export interface BookRecord {
  id: string;
  title: string;
  isbn: string;
  publishedYear: number | null;
  totalCopies: number;
  availableCopies: number;
  authorId: string;
  author: AuthorRecord | null;
  categories: CategoryRecord[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateBookInput {
  title: string;
  isbn: string;
  publishedYear?: number;
  totalCopies: number;
  authorId: string;
  categoryIds?: string[];
}

export type UpdateBookInput = Partial<CreateBookInput>;

export interface BookListQuery {
  page: number;
  limit: number;
  search?: string;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  authorId?: string;
  categoryId?: string;
  publishedYearFrom?: number;
  publishedYearTo?: number;
  availableOnly?: boolean;
}

export interface BookStock {
  totalCopies: number;
  availableCopies: number;
}

export interface BookStockAdjustment {
  totalCopies: number;
  availableCopies: number;
}

export type ResolveBookStock = (current: BookStock) => BookStockAdjustment;

export interface CreateBookRecordInput extends CreateBookInput {
  availableCopies: number;
}
