/**
 * Unit tests for RunScheduledJobsUseCase — the most business-critical
 * M4 logic. The two rules we MUST get right:
 *
 *   1. Idempotency: running the job twice in the same window must
 *      produce zero "newly flipped" events the second time.
 *   2. Only "newly overdue" rows are returned from `flagOverdue` —
 *      a row already flipped by a prior run must not be re-emitted.
 */
import { RunScheduledJobsUseCase } from './run-scheduled-jobs.use-case';
import { IInvoiceRepository, InvoiceWithLines } from '../../domain/entities/invoice.entity';
import { IClientRepository } from '../../../clients/domain/repositories/client.repository.interface';
import { IRefreshTokenRepository } from '../../../auth/domain/repositories/refresh-token.repository.interface';
import { IEventPublisher } from '../../../shared/domain/events';
import { IClock } from '../../../shared/domain/clock';
import { Client, ClientStatus, Role, User } from '@prisma/client';

const FIXED_NOW = new Date('2026-07-15T12:00:00.000Z');

function makeClient(over: Partial<Client> = {}): Client {
  return {
    id: 'c-1',
    name: 'Acme',
    company: null,
    email: 'a@example.com',
    phone: null,
    status: ClientStatus.ACTIVE,
    notes: null,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
    ...over,
  };
}

function makeSut(opts: {
  overdueInvoices?: Array<{ id: string; invoiceNumber: string; clientId: string }>;
  overdueTasks?: Array<{ id: string; title: string; projectName: string; dueDate: Date }>;
  deletedTokens?: number;
} = {}) {
  const invoices: jest.Mocked<IInvoiceRepository> = {
    findById: jest.fn(),
    findByNumber: jest.fn(),
    list: jest.fn(),
    createWithLines: jest.fn(),
    update: jest.fn(),
    flagOverdue: jest.fn(async (_now: Date) => opts.overdueInvoices ?? []),
    findOverdueTasks: jest.fn(async (_now: Date) => opts.overdueTasks ?? []),
  };
  const clients: jest.Mocked<IClientRepository> = {
    findById: jest.fn(async (id) => (id === 'c-1' ? makeClient({ id }) : null)),
    findByEmail: jest.fn(),
    list: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    archive: jest.fn(),
  };
  const refreshTokens: jest.Mocked<IRefreshTokenRepository> = {
    create: jest.fn(),
    findActive: jest.fn(),
    revoke: jest.fn(),
    revokeAllForUser: jest.fn(),
    deleteExpired: jest.fn(async (_before: Date) => opts.deletedTokens ?? 0),
  };
  const events: jest.Mocked<IEventPublisher> = { publish: jest.fn(), publishAsync: jest.fn() };
  const clock: IClock = { now: () => FIXED_NOW };
  const sut = new RunScheduledJobsUseCase(invoices, clients, refreshTokens, events, clock);
  return { sut, invoices, clients, events };
}

describe('RunScheduledJobsUseCase', () => {
  it('returns zeroes on a no-op run (no overdue items)', async () => {
    const { sut } = makeSut();
    const r = await sut.execute();
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.overdueTasks).toBe(0);
      expect(r.value.overdueInvoices).toBe(0);
      expect(r.value.refreshedTokensDeleted).toBe(0);
      expect(r.value.ranAt).toBe(FIXED_NOW.toISOString());
    }
  });

  it('publishes one task.overdue event per overdue task', async () => {
    const due = new Date('2026-07-10T00:00:00.000Z');
    const { sut, events } = makeSut({
      overdueTasks: [
        { id: 't-1', title: 'Ship the thing', projectName: 'Acme CRM', dueDate: due },
      ],
    });
    await sut.execute();
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'task.overdue',
        payload: expect.objectContaining({ taskId: 't-1', taskTitle: 'Ship the thing' }),
      }),
    );
  });

  it('publishes one invoice.overdue event per newly-flipped invoice and looks up the client name', async () => {
    const { sut, events } = makeSut({
      overdueInvoices: [{ id: 'inv-1', invoiceNumber: 'INV-2026-000001', clientId: 'c-1' }],
    });
    await sut.execute();
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'invoice.overdue',
        payload: expect.objectContaining({
          invoiceId: 'inv-1',
          invoiceNumber: 'INV-2026-000001',
          clientName: 'Acme',
        }),
      }),
    );
  });

  it('does NOT publish an event when no rows were flipped (idempotent second run)', async () => {
    // Second-run scenario: flagOverdue returns [] because the previous
    // run already flipped everything.
    const { sut, events } = makeSut({ overdueInvoices: [] });
    await sut.execute();
    expect(events.publish).not.toHaveBeenCalled();
  });

  it('returns the count of tokens deleted (delegated to the repo)', async () => {
    const { sut } = makeSut({ deletedTokens: 7 });
    const r = await sut.execute();
    if (r.ok) expect(r.value.refreshedTokensDeleted).toBe(7);
  });
});
