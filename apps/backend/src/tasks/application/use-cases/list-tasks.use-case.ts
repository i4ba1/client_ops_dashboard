import { Inject, Injectable } from '@nestjs/common';
import { ITaskRepository, ListTasksFilter, ListTasksResult } from '../../domain/repositories/task.repository.interface';
import { TASK_REPOSITORY } from '../../../config/tokens';
import { DEFAULT_LIMIT, MAX_LIMIT } from '../../../shared/pagination';

@Injectable()
export class ListTasksUseCase {
  constructor(@Inject(TASK_REPOSITORY) private readonly repo: ITaskRepository) {}

  execute(filter: Partial<ListTasksFilter>): Promise<ListTasksResult> {
    const page = Math.max(1, filter.page ?? 1);
    const limit = Math.min(MAX_LIMIT, Math.max(1, filter.limit ?? DEFAULT_LIMIT));
    return this.repo.list({ ...filter, page, limit });
  }
}
