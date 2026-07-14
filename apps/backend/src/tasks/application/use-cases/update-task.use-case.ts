import { Inject, Injectable } from '@nestjs/common';
import { ITaskRepository } from '../../domain/repositories/task.repository.interface';
import { IEventPublisher } from '../../../shared/domain/events';
import { EVENT_PUBLISHER, TASK_REPOSITORY } from '../../../config/tokens';
import { AppError, Result, err, ok } from '../../../shared/domain/result';
import { RequestUser } from '../../../common/decorators/current-user.decorator';
import { Priority, TaskStatus } from '@prisma/client';

export interface UpdateTaskInput {
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: Priority;
  assigneeId?: string | null;
  dueDate?: Date | null;
}

@Injectable()
export class UpdateTaskUseCase {
  constructor(
    @Inject(TASK_REPOSITORY) private readonly repo: ITaskRepository,
    @Inject(EVENT_PUBLISHER) private readonly events: IEventPublisher,
  ) {}

  async execute(id: string, input: UpdateTaskInput, actor: RequestUser) {
    const before = await this.repo.findById(id);
    if (!before) return err(AppError.notFound('Task not found'));

    const after = await this.repo.update(id, input);

    if (input.status && input.status !== before.status) {
      await this.events.publish({
        type: 'task.status.changed',
        payload: {
          taskId: id,
          from: before.status,
          to: after.status,
          taskTitle: after.title,
          projectName: '', // M3 will fill from project; for now empty is fine
          actorName: actor.name ?? actor.id,
        },
      });
    }
    return ok(after);
  }
}
