import { ActivityLogService } from '../../src/services/activity-log.service';
import type { ActivityLogRepositoryContract } from '../../src/repositories/contracts';

describe('ActivityLogService', () => {
  it('does not propagate a repository failure to the primary operation', async () => {
    const repository: jest.Mocked<ActivityLogRepositoryContract> = {
      create: jest.fn().mockRejectedValue(new Error('Mongo unavailable')),
      findAll: jest.fn(),
    };
    const service = new ActivityLogService(repository);

    await expect(
      service.record({
        action: 'BOOK_CREATED',
        userId: '39a8b817-b95a-4da5-8a27-dc8c42c7e02c',
        bookId: 'e7e5b3e3-b16c-4c64-b3d7-0c1a94ca73f4',
        meta: {},
      }),
    ).resolves.toBeUndefined();
  });
});
