import { Inject, Injectable } from '@nestjs/common';
import {
  IInvoiceRepository,
  ListInvoicesFilter,
  ListInvoicesResult,
} from '../../domain/entities/invoice.entity';
import { INVOICE_REPOSITORY } from '../../../config/tokens';
import { DEFAULT_LIMIT, MAX_LIMIT } from '../../../shared/pagination';

@Injectable()
export class ListInvoicesUseCase {
  constructor(@Inject(INVOICE_REPOSITORY) private readonly repo: IInvoiceRepository) {}

  execute(filter: Partial<ListInvoicesFilter>): Promise<ListInvoicesResult> {
    const page = Math.max(1, filter.page ?? 1);
    const limit = Math.min(MAX_LIMIT, Math.max(1, filter.limit ?? DEFAULT_LIMIT));
    return this.repo.list({ ...filter, page, limit });
  }
}
