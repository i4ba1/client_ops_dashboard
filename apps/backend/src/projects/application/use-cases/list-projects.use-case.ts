import { Inject, Injectable } from '@nestjs/common';
import {
  IProjectRepository,
  ListProjectsFilter,
  ListProjectsResult,
} from '../../domain/repositories/project.repository.interface';
import { PROJECT_REPOSITORY } from '../../../config/tokens';
import { MAX_LIMIT, DEFAULT_LIMIT } from '../../../shared/pagination';

@Injectable()
export class ListProjectsUseCase {
  constructor(@Inject(PROJECT_REPOSITORY) private readonly repo: IProjectRepository) {}

  execute(filter: Partial<ListProjectsFilter>): Promise<ListProjectsResult> {
    const page = Math.max(1, filter.page ?? 1);
    const limit = Math.min(MAX_LIMIT, Math.max(1, filter.limit ?? DEFAULT_LIMIT));
    return this.repo.list({ ...filter, page, limit });
  }
}
