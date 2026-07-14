import { Module } from '@nestjs/common';
import { ProjectsController } from './presentation/controllers/projects.controller';
import { CreateProjectUseCase } from './application/use-cases/create-project.use-case';
import { UpdateProjectUseCase } from './application/use-cases/update-project.use-case';
import { GetProjectUseCase } from './application/use-cases/get-project.use-case';
import { ListProjectsUseCase } from './application/use-cases/list-projects.use-case';
import { AssignUserToProjectUseCase } from './application/use-cases/assign-user-to-project.use-case';
import { UnassignUserFromProjectUseCase } from './application/use-cases/unassign-user-from-project.use-case';
import { PrismaProjectRepository } from './infrastructure/persistence/prisma-project.repository';
import { PrismaProjectAssigneeRepository } from './infrastructure/persistence/prisma-project-assignee.repository';
import {
  PROJECT_ASSIGNEE_REPOSITORY,
  PROJECT_REPOSITORY,
} from '../config/tokens';
import { ClientsModule } from '../clients/clients.module';
import { ActivityLogModule } from '../activity-log/activity-log.module';

@Module({
  imports: [ClientsModule, ActivityLogModule],
  controllers: [ProjectsController],
  providers: [
    CreateProjectUseCase,
    UpdateProjectUseCase,
    GetProjectUseCase,
    ListProjectsUseCase,
    AssignUserToProjectUseCase,
    UnassignUserFromProjectUseCase,
    PrismaProjectRepository,
    PrismaProjectAssigneeRepository,
    { provide: PROJECT_REPOSITORY, useClass: PrismaProjectRepository },
    { provide: PROJECT_ASSIGNEE_REPOSITORY, useClass: PrismaProjectAssigneeRepository },
  ],
  exports: [PROJECT_REPOSITORY, PROJECT_ASSIGNEE_REPOSITORY],
})
export class ProjectsModule {}
