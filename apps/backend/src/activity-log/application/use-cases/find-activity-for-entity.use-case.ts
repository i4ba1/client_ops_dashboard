import { Inject, Injectable } from '@nestjs/common';
import { IActivityLogRepository } from '../../domain/repositories/activity-log.repository.interface';
import { ACTIVITY_LOG_REPOSITORY } from '../../../config/tokens';
import { ActivityLogPage } from '../../domain/repositories/activity-log.repository.interface';

export interface FindActivityForEntityInput {
  entityType: 'CLIENT' | 'PROJECT' | 'TASK' | 'INVOICE';
  entityId: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class FindActivityForEntityUseCase {
  constructor(
    @Inject(ACTIVITY_LOG_REPOSITORY) private readonly repo: IActivityLogRepository,
  ) {}

  execute(input: FindActivityForEntityInput): Promise<ActivityLogPage> {
    const page = Math.max(1, input.page ?? 1);
    const limit = Math.min(100, Math.max(1, input.limit ?? 20));
    return this.repo.findForEntity(input.entityType, input.entityId, page, limit);
  }
}
