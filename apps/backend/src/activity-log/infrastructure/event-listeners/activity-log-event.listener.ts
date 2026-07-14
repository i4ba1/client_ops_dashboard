import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { RecordActivityUseCase } from '../../application/use-cases/record-activity.use-case';
import { DomainEvent } from '../../../shared/domain/events';

/**
 * Subscribes to domain events and records an audit-log entry for each.
 *
 * Why this lives in `infrastructure/` rather than `application/`:
 * the mapping from a domain event to a human-readable audit entry is
 * presentation concern (the format of the entry is "what humans see
 * in the activity feed"), and the @OnEvent decorator is a NestJS /
 * framework concern. The application layer is untouched.
 */
@Injectable()
export class ActivityLogEventListener {
  private readonly logger = new Logger(ActivityLogEventListener.name);

  constructor(private readonly record: RecordActivityUseCase) {}

  @OnEvent('client.created')
  async onClientCreated(p: Extract<DomainEvent, { type: 'client.created' }>['payload']) {
    await this.safeRecord({
      actorId: p.actorId,
      actorName: 'system',
      action: 'CREATE',
      entityType: 'CLIENT',
      entityId: p.clientId,
      after: { name: p.clientName },
    });
  }

  @OnEvent('client.updated')
  async onClientUpdated(p: Extract<DomainEvent, { type: 'client.updated' }>['payload']) {
    await this.safeRecord({
      actorId: p.actorId,
      actorName: 'system',
      action: 'UPDATE',
      entityType: 'CLIENT',
      entityId: p.clientId,
    });
  }

  @OnEvent('client.archived')
  async onClientArchived(p: Extract<DomainEvent, { type: 'client.archived' }>['payload']) {
    await this.safeRecord({
      actorId: p.actorId,
      actorName: 'system',
      action: 'DELETE',
      entityType: 'CLIENT',
      entityId: p.clientId,
    });
  }

  @OnEvent('project.created')
  async onProjectCreated(p: Extract<DomainEvent, { type: 'project.created' }>['payload']) {
    await this.safeRecord({
      actorId: p.actorId,
      actorName: 'system',
      action: 'CREATE',
      entityType: 'PROJECT',
      entityId: p.projectId,
      after: { name: p.projectName, clientId: p.clientId },
    });
  }

  @OnEvent('project.updated')
  async onProjectUpdated(p: Extract<DomainEvent, { type: 'project.updated' }>['payload']) {
    await this.safeRecord({
      actorId: p.actorId,
      actorName: 'system',
      action: 'UPDATE',
      entityType: 'PROJECT',
      entityId: p.projectId,
    });
  }

  @OnEvent('task.created')
  async onTaskCreated(p: Extract<DomainEvent, { type: 'task.created' }>['payload']) {
    await this.safeRecord({
      actorId: p.actorId,
      actorName: 'system',
      action: 'CREATE',
      entityType: 'TASK',
      entityId: p.taskId,
      after: { title: p.taskTitle, projectId: p.projectId },
    });
  }

  @OnEvent('task.status.changed')
  async onTaskStatusChanged(
    p: Extract<DomainEvent, { type: 'task.status.changed' }>['payload'],
  ) {
    await this.safeRecord({
      actorId: 'system',
      actorName: p.actorName,
      action: 'UPDATE',
      entityType: 'TASK',
      entityId: p.taskId,
      before: { status: p.from },
      after: { status: p.to },
    });
  }

  @OnEvent('invoice.created')
  async onInvoiceCreated(p: Extract<DomainEvent, { type: 'invoice.created' }>['payload']) {
    await this.safeRecord({
      actorId: p.actorId,
      actorName: 'system',
      action: 'CREATE',
      entityType: 'INVOICE',
      entityId: p.invoiceId,
      after: { invoiceNumber: p.invoiceNumber, total: p.total },
    });
  }

  @OnEvent('invoice.updated')
  async onInvoiceUpdated(p: Extract<DomainEvent, { type: 'invoice.updated' }>['payload']) {
    await this.safeRecord({
      actorId: p.actorId,
      actorName: 'system',
      action: 'UPDATE',
      entityType: 'INVOICE',
      entityId: p.invoiceId,
    });
  }

  @OnEvent('invoice.paid')
  async onInvoicePaid(p: Extract<DomainEvent, { type: 'invoice.paid' }>['payload']) {
    await this.safeRecord({
      actorId: p.actorId,
      actorName: 'system',
      action: 'UPDATE',
      entityType: 'INVOICE',
      entityId: p.invoiceId,
      after: { status: 'PAID', total: p.total },
    });
  }

  @OnEvent('invoice.overdue')
  async onInvoiceOverdue(p: Extract<DomainEvent, { type: 'invoice.overdue' }>['payload']) {
    await this.safeRecord({
      actorId: 'system',
      actorName: 'system',
      action: 'UPDATE',
      entityType: 'INVOICE',
      entityId: p.invoiceId,
      before: { status: 'SENT' },
      after: { status: 'OVERDUE' },
    });
  }

  private async safeRecord(
    input: Parameters<RecordActivityUseCase['execute']>[0],
  ): Promise<void> {
    try {
      await this.record.execute(input);
    } catch (e) {
      this.logger.warn(
        `Event-listener activity log write failed: ${(e as Error).message}`,
      );
    }
  }
}
