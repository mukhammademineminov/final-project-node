export interface ListQuery {
  page: number;
  limit: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  filters?: Readonly<Record<string, string | number | boolean>>;
}

export interface PaginatedResult<TEntity> {
  data: TEntity[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ServiceContract<TEntity, TCreate, TUpdate> {
  findById(id: string): Promise<TEntity | null>;
  list(query: ListQuery): Promise<PaginatedResult<TEntity>>;
  create(input: TCreate): Promise<TEntity>;
  update(id: string, input: TUpdate): Promise<TEntity | null>;
  delete(id: string): Promise<boolean>;
}
