import { Inject, Injectable } from '@nestjs/common';
import { IProjectRepository } from '../../domain/repositories/project.repository.interface';
import { IProjectAssigneeRepository } from '../../domain/repositories/project-assignee.repository.interface';
import {
  PROJECT_ASSIGNEE_REPOSITORY,
  PROJECT_REPOSITORY,
} from '../../../config/tokens';
import { AppError, Result, err, ok } from '../../../shared/domain/result';

@Injectable()
export class UnassignUserFromProjectUseCase {
  constructor(
    @Inject(PROJECT_REPOSITORY) private readonly projects: IProjectRepository,
    @Inject(PROJECT_ASSIGNEE_REPOSITORY) private readonly assignees: IProjectAssigneeRepository,
  ) {}

  async execute(projectId: string, userId: string) {
    const project = await this.projects.findById(projectId);
    if (!project) return err(AppError.notFound('Project not found'));
    await this.assignees.remove(projectId, userId);
    return ok({ projectId, userId, removed: true });
  }
}
