import { Inject, Injectable } from '@nestjs/common';
import { IProjectRepository } from '../../domain/repositories/project.repository.interface';
import { IClientRepository } from '../../../clients/domain/repositories/client.repository.interface';
import { IEventPublisher } from '../../../shared/domain/events';
import {
  CLIENT_REPOSITORY,
  EVENT_PUBLISHER,
  PROJECT_REPOSITORY,
} from '../../../config/tokens';
import { AppError, Result, err, ok } from '../../../shared/domain/result';
import { RequestUser } from '../../../common/decorators/current-user.decorator';
import { ProjectStatus } from '@prisma/client';

export interface CreateProjectInput {
  clientId: string;
  name: string;
  description?: string | null;
  status?: ProjectStatus;
  startDate?: Date | null;
  dueDate?: Date | null;
  assigneeIds?: string[];
}

@Injectable()
export class CreateProjectUseCase {
  constructor(
    @Inject(PROJECT_REPOSITORY) private readonly repo: IProjectRepository,
    @Inject(CLIENT_REPOSITORY) private readonly clients: IClientRepository,
    @Inject(EVENT_PUBLISHER) private readonly events: IEventPublisher,
  ) {}

  async execute(input: CreateProjectInput, actor: RequestUser) {
    const client = await this.clients.findById(input.clientId);
    if (!client) return err(AppError.notFound(`Client ${input.clientId} not found`));
    const project = await this.repo.create({
      clientId: input.clientId,
      name: input.name,
      description: input.description ?? null,
      status: input.status ?? 'PLANNING',
      startDate: input.startDate ?? null,
      dueDate: input.dueDate ?? null,
      assigneeIds: input.assigneeIds ?? [],
    });
    await this.events.publish({
      type: 'project.created',
      payload: {
        projectId: project.id,
        projectName: project.name,
        clientId: project.clientId,
        actorId: actor.id,
      },
    });
    return ok(project);
  }
}
