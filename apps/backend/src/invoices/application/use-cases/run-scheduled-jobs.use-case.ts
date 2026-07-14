import { Inject, Injectable, Logger } from '@nestjs/common';
import { IInvoiceRepository } from '../../domain/entities/invoice.entity';
import { IEventPublisher } from '../../../shared/domain/events';
import { IClock } from '../../../shared/domain/clock';
import { EVENT_PUBLISHER, INVOICE_REPOSITORY, CLOCK } from '../../../config/tokens';
import { IClientRepository } from '../../../clients/domain/repositories/client.repository.interface';
import { CLIENT_REPOSITORY } from '../../../config/tokens';
import { IRefreshTokenRepository } from '../../../auth/domain/repositories/refresh-token.repository.interface';
import { REFRESH_TOKEN_REPOSITORY } from '../../../config/tokens';
import { AppError, Result, err, ok } from '../../../shared/domain/result';

export interface RunOverdueJobsOutput {
  overdueTasks: number;
  overdueInvoices: number;
  refreshedTokensDeleted: number;
  ranAt: string;
}

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Runs the two overdue checks (tasks + invoices) and the refresh-token
 * cleanup. Idempotent: each check sets a `notifiedOverdue` flag on the
 * row, so a second invocation in the same window is a no-op.
 *
 * The webhook consumer (M5) will subscribe to `invoice.overdue` and
 * `task.overdue` events emitted here. For M4, we just log the would-be
 * notifications to confirm the event pipeline works end-to-end.
 */
@Injectable()
export class RunScheduledJobsUseCase {
  private readonly logger = new Logger(RunScheduledJobsUseCase.name);

  constructor(
    @Inject(INVOICE_REPOSITORY) private readonly invoices: IInvoiceRepository,
    @Inject(CLIENT_REPOSITORY) private readonly clients: IClientRepository,
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: IRefreshTokenRepository,
    @Inject(EVENT_PUBLISHER) private readonly events: IEventPublisher,
    @Inject(CLOCK) private readonly clock: IClock,
  ) {}

  async execute(): Promise<Result<RunOverdueJobsOutput, AppError>> {
    const now = this.clock.now();
    const cutoff = new Date(now.getTime() - THIRTY_DAYS_MS);

    // -- Overdue tasks -------------------------------------------------------
    // Strategy: query tasks where dueDate < now AND status != DONE AND
    // notifiedOverdue = false. The repository also flips the flag
    // atomically so a concurrent run can't double-notify.
    const overdueTasks = await this.invoices.findOverdueTasks(now);
    for (const t of overdueTasks) {
      this.logger.log(
        `[task.overdue] would notify: "${t.title}" in project "${t.projectName}" (was due ${t.dueDate.toISOString()})`,
      );
      await this.events.publish({
        type: 'task.overdue',
        payload: {
          taskId: t.id,
          taskTitle: t.title,
          projectName: t.projectName,
          dueDate: t.dueDate,
        },
      });
    }

    // -- Overdue invoices ---------------------------------------------------
    // Strategy: the repository flips status to OVERDUE only for rows that
    // are NOT already OVERDUE/PAID. It returns the rows that actually
    // changed so we can dedupe webhook notifications.
    const flipped = await this.invoices.flagOverdue(now);
    for (const inv of flipped) {
      // We need the client name for the event payload. A dedicated
      // projection could avoid this N+1, but at the volume of v1 it's fine.
      const client = await this.clients.findById(inv.clientId);
      this.logger.log(
        `[invoice.overdue] would notify: ${inv.invoiceNumber} (${client?.name ?? '?'})`,
      );
      await this.events.publish({
        type: 'invoice.overdue',
        payload: {
          invoiceId: inv.id,
          invoiceNumber: inv.invoiceNumber,
          clientName: client?.name ?? 'Unknown',
          total: 0, // M5 will resolve total via dedicated projection
          dueDate: now,
        },
      });
    }

    // -- Refresh-token cleanup ---------------------------------------------
    // Deletes revoked/expired tokens older than 30 days. Idempotent: a
    // second run in the same window is a no-op because there's nothing
    // left to delete.
    const deleted = await this.refreshTokens.deleteExpired(cutoff);
    this.logger.log(`[refresh-token cleanup] removed ${deleted} old tokens`);

    return ok({
      overdueTasks: overdueTasks.length,
      overdueInvoices: flipped.length,
      refreshedTokensDeleted: deleted,
      ranAt: now.toISOString(),
    });
  }
}
