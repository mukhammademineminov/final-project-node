import type { ActivityLogRepositoryContract } from '../repositories/contracts';
import type {
  ActivityLogQuery,
  ActivityLogRecord,
  CreateActivityLogInput,
} from '../types/activity-log';
import type { PaginatedResult } from '../types/pagination';
import { getErrorDetails } from '../utils/error-details';
import logger from '../utils/logger';
import type { ActivityLogServiceContract } from './contracts';

export class ActivityLogService implements ActivityLogServiceContract {
  constructor(
    private readonly activityLogRepository: ActivityLogRepositoryContract,
  ) {}

  async record(input: CreateActivityLogInput): Promise<void> {
    try {
      await this.activityLogRepository.create(input);
    } catch (error: unknown) {
      logger.error(
        'Failed to write activity log',
        getErrorDetails(error),
      );
    }
  }

  list(
    query: ActivityLogQuery,
  ): Promise<PaginatedResult<ActivityLogRecord>> {
    return this.activityLogRepository.findAll(query);
  }
}
