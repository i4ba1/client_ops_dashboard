import { Injectable } from '@nestjs/common';
import { Prisma, Task, TaskStatus, Priority } from '@prisma/client';
import { PrismaService } from '../../../config/prisma.service';
import {
  ITaskRepository,
  ListTasksFilter,
  ListTasksResult,
} from '../../domain/repositories/task.repository.interface';

@Injectable()
export class PrismaTaskRepository implements ITaskRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string): Promise<Task | null> {
    return this.prisma.task.findUnique({ where: { id } });
  }

  async list(filter: ListTasksFilter): Promise<ListTasksResult> {
    const where: Prisma.TaskWhereInput = {};
    if (filter.projectId) where.projectId = filter.projectId;
    if (filter.status) where.status = filter.status;
    if (filter.assigneeId) where.assigneeId = filter.assigneeId;
    if (filter.priority) where.priority = filter.priority;
    if (filter.search) {
      where.OR = [
        { title: { contains: filter.search, mode: 'insensitive' } },
        { description: { contains: filter.search, mode: 'insensitive' } },
      ];
    }
    const skip = (filter.page - 1) * filter.limit;
    const [items, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: filter.limit,
        include: {
          assignee: { select: { id: true, name: true, email: true } },
          project: { select: { id: true, name: true } },
        },
      }),
      this.prisma.task.count({ where }),
    ]);
    return {
      items,
      total,
      page: filter.page,
      limit: filter.limit,
      totalPages: Math.ceil(total / filter.limit),
    };
  }

  create(input: {
    projectId: string;
    title: string;
    description?: string | null;
    status?: TaskStatus;
    priority?: Priority;
    assigneeId?: string | null;
    dueDate?: Date | null;
  }): Promise<Task> {
    return this.prisma.task.create({ data: input });
  }

  update(
    id: string,
    patch: Partial<{
      title: string;
      description: string | null;
      status: TaskStatus;
      priority: Priority;
      assigneeId: string | null;
      dueDate: Date | null;
    }>,
  ): Promise<Task> {
    return this.prisma.task.update({ where: { id }, data: patch });
  }

  async remove(id: string): Promise<void> {
    await this.prisma.task.delete({ where: { id } });
  }
}
