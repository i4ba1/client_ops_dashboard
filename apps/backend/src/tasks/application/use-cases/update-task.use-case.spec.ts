/**
 * Unit tests for the UpdateTaskUseCase — exercises the status-change
 * event emission path (the rule "status change publishes
 * task.status.changed" lives here, not in the repository or controller).
 */
import { UpdateTaskUseCase } from './update-task.use-case';
import { ITaskRepository } from '../../domain/repositories/task.repository.interface';
import { IEventPublisher } from '../../../shared/domain/events';
import { Priority, Role, Task, TaskStatus } from '@prisma/client';

function makeTask(over: Partial<Task> = {}): Task {
  return {
    id: 't-1',
    projectId: 'p-1',
    title: 'T',
    description: null,
    status: TaskStatus.TODO,
    priority: Priority.MEDIUM,
    assigneeId: null,
    dueDate: null,
    notifiedOverdue: false,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
    ...over,
  };
}

function makeSut() {
  const repo: jest.Mocked<ITaskRepository> = {
    findById: jest.fn(),
    list: jest.fn(),
    create: jest.fn(),
    update: jest.fn(async (id, patch) => makeTask({ id, ...patch })),
    remove: jest.fn(),
  };
  const events: jest.Mocked<IEventPublisher> = { publish: jest.fn(), publishAsync: jest.fn() };
  const sut = new UpdateTaskUseCase(repo, events);
  return { sut, repo, events };
}

const actor = { id: 'u-1', role: Role.STAFF, name: 'Sam' };

describe('UpdateTaskUseCase', () => {
  it('returns 404 when the task does not exist', async () => {
    const { sut, repo } = makeSut();
    repo.findById.mockResolvedValue(null);
    const r = await sut.execute('missing', { title: 'X' }, actor);
    expect(r.ok).toBe(false);
  });

  it('does NOT emit status.changed when status is unchanged', async () => {
    const { sut, repo, events } = makeSut();
    repo.findById.mockResolvedValue(makeTask({ status: TaskStatus.IN_PROGRESS }));
    await sut.execute('t-1', { title: 'Renamed' }, actor);
    expect(events.publish).not.toHaveBeenCalled();
  });

  it('emits task.status.changed when status moves to a new value', async () => {
    const { sut, repo, events } = makeSut();
    repo.findById.mockResolvedValue(makeTask({ status: TaskStatus.TODO }));
    await sut.execute('t-1', { status: TaskStatus.DONE }, actor);
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'task.status.changed',
        payload: expect.objectContaining({ from: 'TODO', to: 'DONE', taskTitle: 'T', actorName: 'Sam' }),
      }),
    );
  });
});
