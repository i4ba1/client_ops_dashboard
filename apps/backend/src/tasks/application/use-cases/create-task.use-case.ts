import { Inject, Injectable } from '@nestjs/common';
import { ITaskRepository } from '../../domain/repositories/task.repository.interface';
import { IProjectRepository } from '../../../projects/domain/repositories/project.repository.interface';
import { IEventPublisher } from '../../../shared/domain/events';
import {
  EVENT_PUBLISHER,
  PROJECT_REPOSITORY,
  TASK_REPOSITORY,
} from '../../../config/tokens';
import { AppError, Result, err, ok } from '../../../shared/domain/result';
import { RequestUser } from '../../../common/decorators/current-user.decorator';
import { Priority, TaskStatus } from '@prisma/client';

export interface CreateTaskInput {
  projectId: string;
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: Priority;
  assigneeId?: string | null;
  dueDate?: Date | null;
}

@Injectable()
export class CreateTaskUseCase {
  constructor(
    @Inject(TASK_REPOSITORY) private readonly repo: ITaskRepository,
    @Inject(PROJECT_REPOSITORY) private readonly projects: IProjectRepository,
    @Inject(EVENT_PUBLISHER) private readonly events: IEventPublisher,
  ) {}

  async execute(input: CreateTaskInput, actor: RequestUser) {
    const project = await this.projects.findById(input.projectId);
    if (!project) return err(AppError.notFound(`Project ${input.projectId} not found`));
    const task = await this.repo.create({
      projectId: input.projectId,
      title: input.title,
      description: input.description ?? null,
      status: input.status ?? 'TODO',
      priority: input.priority ?? 'MEDIUM',
      assigneeId: input.assigneeId ?? null,
      dueDate: input.dueDate ?? null,
    });
    await this.events.publish({
      type: 'task.created',
      payload: {
        taskId: task.id,
        taskTitle: task.title,
        projectId: task.projectId,
        actorId: actor.id,
      },
    });
    return ok(task);
  }
}
