import { Module } from '@nestjs/common';
import { TasksController } from './presentation/controllers/tasks.controller';
import { CreateTaskUseCase } from './application/use-cases/create-task.use-case';
import { UpdateTaskUseCase } from './application/use-cases/update-task.use-case';
import { GetTaskUseCase } from './application/use-cases/get-task.use-case';
import { ListTasksUseCase } from './application/use-cases/list-tasks.use-case';
import { DeleteTaskUseCase } from './application/use-cases/delete-task.use-case';
import { PrismaTaskRepository } from './infrastructure/persistence/prisma-task.repository';
import { TASK_REPOSITORY } from '../config/tokens';
import { ProjectsModule } from '../projects/projects.module';
import { ActivityLogModule } from '../activity-log/activity-log.module';

@Module({
  imports: [ProjectsModule, ActivityLogModule],
  controllers: [TasksController],
  providers: [
    CreateTaskUseCase,
    UpdateTaskUseCase,
    GetTaskUseCase,
    ListTasksUseCase,
    DeleteTaskUseCase,
    PrismaTaskRepository,
    { provide: TASK_REPOSITORY, useClass: PrismaTaskRepository },
  ],
  exports: [TASK_REPOSITORY],
})
export class TasksModule {}
