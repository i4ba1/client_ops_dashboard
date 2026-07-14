import { Inject, Injectable } from '@nestjs/common';
import { IProjectRepository } from '../../domain/repositories/project.repository.interface';
import { IEventPublisher } from '../../../shared/domain/events';
import { EVENT_PUBLISHER, PROJECT_REPOSITORY } from '../../../config/tokens';
import { AppError, Result, err, ok } from '../../../shared/domain/result';
import { RequestUser } from '../../../common/decorators/current-user.decorator';
import { ProjectStatus } from '@prisma/client';

export interface UpdateProjectInput {
  name?: string;
  description?: string | null;
  status?: ProjectStatus;
  startDate?: Date | null;
  dueDate?: Date | null;
}

@Injectable()
export class UpdateProjectUseCase {
  constructor(
    @Inject(PROJECT_REPOSITORY) private readonly repo: IProjectRepository,
    @Inject(EVENT_PUBLISHER) private readonly events: IEventPublisher,
  ) {}

  async execute(id: string, input: UpdateProjectInput, actor: RequestUser) {
    const before = await this.repo.findById(id);
    if (!before) return err(AppError.notFound('Project not found'));
    const after = await this.repo.update(id, input);
    await this.events.publish({
      type: 'project.updated',
      payload: { projectId: id, actorId: actor.id },
    });
    return ok(after);
  }
}
