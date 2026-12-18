import type { RequestHandler } from 'express';
import type { ParsedQs } from 'qs';
import type { ActivityLogServiceContract } from '../services/contracts';
import type { ApiSuccess } from '../types/api';
import type { ActivityLogQuery, ActivityLogRecord } from '../types/activity-log';
import type { PaginatedResult } from '../types/pagination';
import { activityLogListQuery } from '../validators/activity-log.validators';

type ActivityLogListResponse = ApiSuccess<
  PaginatedResult<ActivityLogRecord>
>;

export class ActivityLogController {
  constructor(
    private readonly activityLogService: ActivityLogServiceContract,
  ) {}

  readonly list: RequestHandler<
    Record<string, never>,
    ActivityLogListResponse,
    unknown,
    ParsedQs
  > = async (req, res, next): Promise<void> => {
    try {
      const query: ActivityLogQuery = activityLogListQuery.parse(req.query);
      const result = await this.activityLogService.list(query);
      res.json({ success: true, data: result });
    } catch (error: unknown) {
      next(error);
    }
  };
}
