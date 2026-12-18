import { Schema, model } from 'mongoose';
import type {
  ActivityAction,
  CreateActivityLogInput,
} from '../../types/activity-log';

export interface ActivityLogDocument
  extends Omit<CreateActivityLogInput, 'bookId'> {
  bookId?: string;
  createdAt: Date;
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const activityLogSchema = new Schema<ActivityLogDocument>({
  action: {
    type: String,
    required: true,
    enum: [
      'BOOK_CREATED',
      'BOOK_DELETED',
      'BOOK_BORROWED',
      'BOOK_RETURNED',
      'REVIEW_ADDED',
    ] satisfies ActivityAction[],
  },
  userId: {
    type: String,
    required: true,
    match: uuidPattern,
  },
  bookId: {
    type: String,
    match: uuidPattern,
  },
  meta: {
    type: Schema.Types.Mixed,
    required: true,
    default: {},
    validate: {
      validator: (value: unknown) =>
        typeof value === 'object' && value !== null && !Array.isArray(value),
      message: 'meta must be an object',
    },
  },
  createdAt: {
    type: Date,
    required: true,
    default: Date.now,
  },
});

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ userId: 1 });

export const ActivityLogModel = model<ActivityLogDocument>(
  'ActivityLog',
  activityLogSchema,
  'activity_logs',
);
