import { Project, ProjectStatus } from '@prisma/client';

export interface ListProjectsFilter {
  clientId?: string;
  status?: ProjectStatus;
  search?: string;
  assigneeId?: string;
  page: number;
  limit: number;
}

export interface ListProjectsResult {
  items: (Project & { client?: { id: string; name: string } | null; _count?: { tasks: number; assignees: number } })[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IProjectRepository {
  findById(id: string): Promise<Project | null>;
  list(filter: ListProjectsFilter): Promise<ListProjectsResult>;
  create(input: {
    clientId: string;
    name: string;
    description?: string | null;
    status?: ProjectStatus;
    startDate?: Date | null;
    dueDate?: Date | null;
    assigneeIds?: string[];
  }): Promise<Project>;
  update(
    id: string,
    patch: Partial<{
      name: string;
      description: string | null;
      status: ProjectStatus;
      startDate: Date | null;
      dueDate: Date | null;
    }>,
  ): Promise<Project>;
  archive(id: string): Promise<Project>;
}
