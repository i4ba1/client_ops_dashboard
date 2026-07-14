import { Inject, Injectable } from '@nestjs/common';
import { IActivityLogRepository } from '../../domain/repositories/activity-log.repository.interface';
import { ACTIVITY_LOG_REPOSITORY } from '../../../config/tokens';
import { ActivityLog } from '../../domain/entities/activity-log.entity';

@Injectable()
export class FindRecentActivityUseCase {
  constructor(
    @Inject(ACTIVITY_LOG_REPOSITORY) private readonly repo: IActivityLogRepository,
  ) {}

  execute(limit = 10): Promise<ActivityLog[]> {
    return this.repo.findRecent(limit);
  }
}
