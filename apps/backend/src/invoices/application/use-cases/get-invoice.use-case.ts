import { Inject, Injectable } from '@nestjs/common';
import { IInvoiceRepository } from '../../domain/entities/invoice.entity';
import { INVOICE_REPOSITORY } from '../../../config/tokens';
import { AppError, Result, err, ok } from '../../../shared/domain/result';

@Injectable()
export class GetInvoiceUseCase {
  constructor(@Inject(INVOICE_REPOSITORY) private readonly repo: IInvoiceRepository) {}

  async execute(id: string) {
    const invoice = await this.repo.findById(id);
    if (!invoice) return err(AppError.notFound('Invoice not found'));
    return ok(invoice);
  }
}
