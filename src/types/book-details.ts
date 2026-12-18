import type { UserRole } from './user';

export interface BookReview {
  userId: string;
  rating: number;
  comment: string;
  createdAt: Date;
}

export interface BookDetailsRecord {
  bookId: string;
  description: string;
  tags: string[];
  language: string;
  pageCount: number | null;
  publisher: string;
  reviews: BookReview[];
  averageRating: number;
  reviewCount: number;
}

export interface UpsertBookDetailsInput {
  description: string;
  tags: string[];
  language: string;
  pageCount: number;
  publisher: string;
}

export interface AddBookReviewInput {
  rating: number;
  comment: string;
}

export interface ReviewActor {
  id: string;
  role: UserRole;
}
