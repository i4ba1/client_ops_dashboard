/**
 * Unit tests for the CreateClientUseCase. Demonstrates the DIP boundary
 * working: pure business logic, no DB, no Mongo, no NestJS — just the
 * use case talking to four stubbed collaborators.
 */
import { CreateClientUseCase } from './create-client.use-case';
import { IClientRepository } from '../../domain/repositories/client.repository.interface';
import { IEventPublisher } from '../../../shared/domain/events';
import { Client, ClientStatus, Role } from '@prisma/client';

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

function makeSut() {
  const repo: jest.Mocked<IClientRepository> = {
    findById: jest.fn(),
    findByEmail: jest.fn(),
    list: jest.fn(),
    create: jest.fn(async (input) => makeClient({ email: input.email, name: input.name })),
    update: jest.fn(),
    archive: jest.fn(),
  };
  const events: jest.Mocked<IEventPublisher> = {
    publish: jest.fn(),
    publishAsync: jest.fn(),
  };
  const sut = new CreateClientUseCase(repo, events);
  return { sut, repo, events };
}

const actor = { id: 'u-1', role: Role.ADMIN };

describe('CreateClientUseCase', () => {
  it('creates a new client and emits client.created', async () => {
    const { sut, repo, events } = makeSut();
    repo.findByEmail.mockResolvedValue(null);
    const r = await sut.execute({ name: 'Acme', email: 'a@example.com' }, actor);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.name).toBe('Acme');
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Acme', email: 'a@example.com', status: 'ACTIVE' }),
    );
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'client.created', payload: expect.any(Object) }),
    );
  });

  it('rejects when email already exists (CONFLICT)', async () => {
    const { sut, repo } = makeSut();
    repo.findByEmail.mockResolvedValue(makeClient({ email: 'a@example.com' }));
    const r = await sut.execute({ name: 'Acme', email: 'a@example.com' }, actor);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.kind).toBe('CONFLICT');
  });

  it('lowercases the email before persisting', async () => {
    const { sut, repo } = makeSut();
    repo.findByEmail.mockResolvedValue(null);
    await sut.execute({ name: 'Acme', email: 'A@Example.COM' }, actor);
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ email: 'a@example.com' }));
  });

  it('propagates unexpected repository failures (does not swallow them)', async () => {
    const { sut, repo } = makeSut();
    repo.findByEmail.mockResolvedValue(null);
    repo.create.mockRejectedValue(new Error('db down'));
    // Use case does not wrap DB errors — the global filter handles them.
    // The test asserts we do not silently swallow real failures.
    await expect(
      sut.execute({ name: 'Acme', email: 'a@example.com' }, actor),
    ).rejects.toThrow('db down');
  });
});
