import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { RunScheduledJobsUseCase } from '../../application/use-cases/run-scheduled-jobs.use-case';

/**
 * Schedule (per PRD §11):
 *   - overdue-task check     every 15 min
 *   - overdue-invoice check   daily at 08:00
 *   - refresh-token cleanup  daily at 03:00
 *
 * All three are idempotent: the repository sets a `notifiedOverdue`
 * flag on each row it processes, so a second invocation in the same
 * window is a no-op. The use case also returns counts so we can
 * observability-check from logs.
 */
@Injectable()
export class ScheduledJobsService {
  private readonly logger = new Logger(ScheduledJobsService.name);

  constructor(private readonly runJobs: RunScheduledJobsUseCase) {}

  @Cron(CronExpression.EVERY_30_MINUTES)
  async overdueTaskCheck() {
    const r = await this.runJobs.execute();
    if (r.ok) {
      this.logger.log(
        `scheduled: overdue tasks=${r.value.overdueTasks}, overdue invoices=${r.value.overdueInvoices}, tokens deleted=${r.value.refreshedTokensDeleted}`,
      );
    } else {
      this.logger.error(`scheduled: ${r.error.kind} ${r.error.message}`);
    }
  }

  @Cron('0 8 * * *')
  async overdueInvoiceCheck() {
    const r = await this.runJobs.execute();
    if (r.ok) this.logger.log(`08:00 overdue run: ${JSON.stringify(r.value)}`);
  }

  @Cron('0 3 * * *')
  async refreshTokenCleanup() {
    const r = await this.runJobs.execute();
    if (r.ok) this.logger.log(`03:00 cleanup run: ${JSON.stringify(r.value)}`);
  }
}
