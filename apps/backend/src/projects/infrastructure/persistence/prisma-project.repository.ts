import { Injectable } from '@nestjs/common';
import { Prisma, Project, ProjectStatus } from '@prisma/client';
import { PrismaService } from '../../../config/prisma.service';
import {
  IProjectRepository,
  ListProjectsFilter,
  ListProjectsResult,
} from '../../domain/repositories/project.repository.interface';

@Injectable()
export class PrismaProjectRepository implements IProjectRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string): Promise<Project | null> {
    return this.prisma.project.findUnique({ where: { id } });
  }

  async list(filter: ListProjectsFilter): Promise<ListProjectsResult> {
    const where: Prisma.ProjectWhereInput = {};
    if (filter.clientId) where.clientId = filter.clientId;
    if (filter.status) where.status = filter.status;
    if (filter.assigneeId) {
      where.assignees = { some: { userId: filter.assigneeId } };
    }
    if (filter.search) {
      where.OR = [
        { name: { contains: filter.search, mode: 'insensitive' } },
        { description: { contains: filter.search, mode: 'insensitive' } },
      ];
    }
    const skip = (filter.page - 1) * filter.limit;

    const [items, total] = await Promise.all([
      this.prisma.project.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: filter.limit,
        include: {
          client: { select: { id: true, name: true } },
          _count: { select: { tasks: true, assignees: true } },
        },
      }),
      this.prisma.project.count({ where }),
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
    clientId: string;
    name: string;
    description?: string | null;
    status?: ProjectStatus;
    startDate?: Date | null;
    dueDate?: Date | null;
    assigneeIds?: string[];
  }): Promise<Project> {
    const { assigneeIds = [], ...rest } = input;
    return this.prisma.project.create({
      data: {
        ...rest,
        assignees: assigneeIds.length
          ? { create: assigneeIds.map((userId) => ({ userId })) }
          : undefined,
      },
    });
  }

  update(
    id: string,
    patch: Partial<{
      name: string;
      description: string | null;
      status: ProjectStatus;
      startDate: Date | null;
      dueDate: Date | null;
    }>,
  ): Promise<Project> {
    return this.prisma.project.update({ where: { id }, data: patch });
  }

  archive(id: string): Promise<Project> {
    return this.prisma.project.update({ where: { id }, data: { status: 'COMPLETED' } });
  }
}
