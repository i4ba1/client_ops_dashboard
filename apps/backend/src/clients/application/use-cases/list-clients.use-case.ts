import { Inject, Injectable } from '@nestjs/common';
import {
  IClientRepository,
  ListClientsFilter,
  ListClientsResult,
} from '../../domain/repositories/client.repository.interface';
import { CLIENT_REPOSITORY } from '../../../config/tokens';
import { DEFAULT_LIMIT, MAX_LIMIT } from '../../../shared/pagination';

@Injectable()
export class ListClientsUseCase {
  constructor(@Inject(CLIENT_REPOSITORY) private readonly repo: IClientRepository) {}

  execute(filter: Partial<ListClientsFilter>): Promise<ListClientsResult> {
    const page = Math.max(1, filter.page ?? 1);
    const limit = Math.min(MAX_LIMIT, Math.max(1, filter.limit ?? DEFAULT_LIMIT));
    return this.repo.list({
      search: filter.search,
      status: filter.status,
      sortBy: filter.sortBy,
      sortDir: filter.sortDir,
      page,
      limit,
    });
  }
}
