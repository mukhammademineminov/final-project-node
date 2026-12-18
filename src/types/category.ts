export interface CategoryRecord {
  id: string;
  name: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateCategoryInput {
  name: string;
  description?: string;
}

export type UpdateCategoryInput = Partial<CreateCategoryInput>;
