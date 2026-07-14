import { Inject, Injectable, Logger } from '@nestjs/common';
import { IActivityLogRepository } from '../../domain/repositories/activity-log.repository.interface';
import { ACTIVITY_LOG_REPOSITORY } from '../../../config/tokens';
import { RecordActivityInput, ActivityLog } from '../../domain/entities/activity-log.entity';

export interface RecordActivityOutput {
  ok: true;
  log?: ActivityLog;
}

/**
 * Writes an activity log entry. Failures are non-fatal: a Mongo blip must
 * not 500 the originating user action. The PRD audit log is append-only
 * and best-effort — we still try hard, but we log-and-swallow on failure.
 */
@Injectable()
export class RecordActivityUseCase {
  private readonly logger = new Logger(RecordActivityUseCase.name);

  constructor(
    @Inject(ACTIVITY_LOG_REPOSITORY) private readonly repo: IActivityLogRepository,
  ) {}

  async execute(input: RecordActivityInput): Promise<RecordActivityOutput> {
    try {
      const log = await this.repo.record(input);
      return { ok: true, log };
    } catch (e) {
      this.logger.warn(
        `Failed to record activity log (${input.action} ${input.entityType} ${input.entityId}): ${(e as Error).message}`,
      );
      return { ok: true }; // non-fatal
    }
  }
}
