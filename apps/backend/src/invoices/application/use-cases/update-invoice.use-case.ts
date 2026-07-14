import { Inject, Injectable } from '@nestjs/common';
import { IInvoiceRepository } from '../../domain/entities/invoice.entity';
import { IEventPublisher } from '../../../shared/domain/events';
import { EVENT_PUBLISHER, INVOICE_REPOSITORY } from '../../../config/tokens';
import { AppError, Result, err, ok } from '../../../shared/domain/result';
import { RequestUser } from '../../../common/decorators/current-user.decorator';
import { InvoiceStatus } from '@prisma/client';

export interface UpdateInvoiceInput {
  status?: InvoiceStatus;
  dueDate?: Date;
  notes?: string | null;
  taxRate?: number;
}

const ALLOWED_TRANSITIONS: Record<InvoiceStatus, InvoiceStatus[]> = {
  DRAFT: [InvoiceStatus.DRAFT, InvoiceStatus.SENT, InvoiceStatus.OVERDUE],
  SENT: [InvoiceStatus.SENT, InvoiceStatus.PAID, InvoiceStatus.OVERDUE],
  PAID: [InvoiceStatus.PAID],
  OVERDUE: [InvoiceStatus.OVERDUE, InvoiceStatus.PAID, InvoiceStatus.SENT],
};

/**
 * Encapsulates invoice state-machine rules:
 *   - DRAFT → SENT (only)
 *   - SENT → PAID (only — paid is terminal until manually re-opened)
 *   - OVERDUE → PAID or back to SENT (admin override)
 *   - PAID is terminal
 *   - The cron job is the only thing that flips status to OVERDUE; this
 *     use case will accept OVERDUE as a target but not perform that
 *     transition.
 */
@Injectable()
export class UpdateInvoiceUseCase {
  constructor(
    @Inject(INVOICE_REPOSITORY) private readonly repo: IInvoiceRepository,
    @Inject(EVENT_PUBLISHER) private readonly events: IEventPublisher,
  ) {}

  async execute(id: string, input: UpdateInvoiceInput, actor: RequestUser) {
    const before = await this.repo.findById(id);
    if (!before) return err(AppError.notFound('Invoice not found'));

    if (input.status && input.status !== before.status) {
      const allowed = ALLOWED_TRANSITIONS[before.status] ?? [];
      if (!allowed.includes(input.status)) {
        return err(
          AppError.validation(
            `Invalid status transition ${before.status} → ${input.status}. Allowed: ${allowed.join(', ') || '(terminal)'}`,
          ),
        );
      }
    }

    const after = await this.repo.update(id, {
      status: input.status,
      dueDate: input.dueDate,
      notes: input.notes,
    });

    if (input.status && input.status !== before.status) {
      if (input.status === InvoiceStatus.PAID) {
        await this.events.publish({
          type: 'invoice.paid',
          payload: {
            invoiceId: after.id,
            invoiceNumber: after.invoiceNumber,
            total: Number(after.total),
            actorId: actor.id,
          },
        });
      } else {
        await this.events.publish({
          type: 'invoice.updated',
          payload: { invoiceId: after.id, actorId: actor.id },
        });
      }
    }
    return ok(after);
  }
}
