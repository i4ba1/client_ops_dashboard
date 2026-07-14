import { Inject, Injectable } from '@nestjs/common';
import { IProjectRepository } from '../../domain/repositories/project.repository.interface';
import { IProjectAssigneeRepository } from '../../domain/repositories/project-assignee.repository.interface';
import {
  PROJECT_ASSIGNEE_REPOSITORY,
  PROJECT_REPOSITORY,
} from '../../../config/tokens';
import { AppError, Result, err, ok } from '../../../shared/domain/result';
import { RequestUser } from '../../../common/decorators/current-user.decorator';

@Injectable()
export class AssignUserToProjectUseCase {
  constructor(
    @Inject(PROJECT_REPOSITORY) private readonly projects: IProjectRepository,
    @Inject(PROJECT_ASSIGNEE_REPOSITORY) private readonly assignees: IProjectAssigneeRepository,
  ) {}

  async execute(projectId: string, userId: string, _actor: RequestUser) {
    const project = await this.projects.findById(projectId);
    if (!project) return err(AppError.notFound('Project not found'));
    try {
      const row = await this.assignees.add(projectId, userId);
      return ok(row);
    } catch (e) {
      // Unique violation → already assigned, treat as idempotent
      if ((e as { code?: string }).code === 'P2002') {
        return ok({ projectId, userId, alreadyAssigned: true } as unknown as Awaited<ReturnType<IProjectAssigneeRepository['add']>>);
      }
      throw e;
    }
  }
}
