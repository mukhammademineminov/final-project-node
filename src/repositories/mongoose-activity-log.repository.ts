import type { FilterQuery } from 'mongoose';
import type { ActivityLogDocument } from '../models/mongoose/activity-log';
import { ActivityLogModel } from '../models/mongoose/activity-log';
import type {
  ActivityLogQuery,
  ActivityLogRecord,
  CreateActivityLogInput,
} from '../types/activity-log';
import type { PaginatedResult } from '../types/pagination';
import type { ActivityLogRepositoryContract } from './contracts';

function toActivityLogRecord(document: {
  _id: { toString(): string };
  action: ActivityLogRecord['action'];
  userId: string;
  bookId?: string;
  meta: Record<string, unknown>;
  createdAt: Date;
}): ActivityLogRecord {
  return {
    id: document._id.toString(),
    action: document.action,
    userId: document.userId,
    bookId: document.bookId ?? null,
    meta: document.meta,
    createdAt: document.createdAt,
  };
}

export class MongooseActivityLogRepository
  implements ActivityLogRepositoryContract
{
  async create(input: CreateActivityLogInput): Promise<void> {
    await ActivityLogModel.create(input);
  }

  async findAll(
    query: ActivityLogQuery,
  ): Promise<PaginatedResult<ActivityLogRecord>> {
    const filter: FilterQuery<ActivityLogDocument> = {};
    if (query.action) {
      filter.action = query.action;
    }
    if (query.userId) {
      filter.userId = query.userId;
    }

    const [documents, total] = await Promise.all([
      ActivityLogModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .exec(),
      ActivityLogModel.countDocuments(filter),
    ]);

    return {
      data: documents.map(toActivityLogRecord),
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    };
  }
}
