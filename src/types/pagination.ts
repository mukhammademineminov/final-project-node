export interface ListQuery {
  page: number;
  limit: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  filters?: Readonly<Record<string, string | number | boolean>>;
}

export interface PaginationQuery {
  page: number;
  limit: number;
  search?: string;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  filters?: Readonly<Record<string, boolean | number | string>>;
}

export interface PaginatedResult<TEntity> {
  data: TEntity[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
