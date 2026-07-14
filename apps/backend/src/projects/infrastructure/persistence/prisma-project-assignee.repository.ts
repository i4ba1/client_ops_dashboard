import { Injectable } from '@nestjs/common';
import { Prisma, ProjectAssignee } from '@prisma/client';
import { PrismaService } from '../../../config/prisma.service';
import { IProjectAssigneeRepository } from '../../domain/repositories/project-assignee.repository.interface';

@Injectable()
export class PrismaProjectAssigneeRepository implements IProjectAssigneeRepository {
  constructor(private readonly prisma: PrismaService) {}

  add(projectId: string, userId: string): Promise<ProjectAssignee> {
    return this.prisma.projectAssignee.create({ data: { projectId, userId } });
  }

  async remove(projectId: string, userId: string): Promise<void> {
    await this.prisma.projectAssignee.deleteMany({ where: { projectId, userId } });
  }

  listForProject(projectId: string) {
    return this.prisma.projectAssignee.findMany({
      where: { projectId },
      include: { user: { select: { id: true, email: true, name: true, role: true } } },
    });
  }

  listForUser(userId: string): Promise<ProjectAssignee[]> {
    return this.prisma.projectAssignee.findMany({ where: { userId } });
  }
}
