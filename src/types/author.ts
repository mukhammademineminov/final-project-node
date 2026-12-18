export interface AuthorRecord {
  id: string;
  name: string;
  bio: string | null;
  nationality: string | null;
  birthYear: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateAuthorInput {
  name: string;
  bio?: string;
  nationality?: string;
  birthYear?: number;
}

export type UpdateAuthorInput = Partial<CreateAuthorInput>;
