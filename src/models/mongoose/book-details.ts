import {
  HydratedDocument,
  Schema,
  model,
} from 'mongoose';
import type { BookReview } from '../../types/book-details';

export interface BookDetailsDocument {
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

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const reviewSchema = new Schema<BookReview>(
  {
    userId: {
      type: String,
      required: true,
      match: uuidPattern,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: Number.isInteger,
    },
    comment: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 2000,
    },
    createdAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { _id: false },
);

const bookDetailsSchema = new Schema<BookDetailsDocument>({
  bookId: {
    type: String,
    required: true,
    match: uuidPattern,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 5000,
    default: '',
  },
  tags: {
    type: [{ type: String, trim: true, minlength: 1, maxlength: 50 }],
    default: [],
    validate: {
      validator: (tags: string[]) => new Set(tags).size === tags.length,
      message: 'Tags must be unique',
    },
  },
  language: {
    type: String,
    trim: true,
    maxlength: 50,
    default: '',
  },
  pageCount: {
    type: Number,
    validate: {
      validator: (value: number | null) =>
        value === null ||
        (Number.isInteger(value) && value >= 1 && value <= 10000),
      message: 'pageCount must be null or an integer between 1 and 10000',
    },
    default: null,
  },
  publisher: {
    type: String,
    trim: true,
    maxlength: 200,
    default: '',
  },
  reviews: {
    type: [reviewSchema],
    default: [],
  },
  averageRating: {
    type: Number,
    min: 0,
    max: 5,
    default: 0,
  },
  reviewCount: {
    type: Number,
    min: 0,
    validate: Number.isInteger,
    default: 0,
  },
});

bookDetailsSchema.index({ bookId: 1 }, { unique: true });
bookDetailsSchema.index({ tags: 1 });
bookDetailsSchema.pre(
  'validate',
  function (this: HydratedDocument<BookDetailsDocument>): void {
    const ratings = this.reviews.map((review) => review.rating);
    this.reviewCount = ratings.length;
    this.averageRating =
      ratings.length === 0
        ? 0
        : ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
  },
);

export const BookDetailsModel = model<BookDetailsDocument>(
  'BookDetails',
  bookDetailsSchema,
  'book_details',
);
