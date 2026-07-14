import { ProjectAssignee } from '@prisma/client';

export interface IProjectAssigneeRepository {
  add(projectId: string, userId: string): Promise<ProjectAssignee>;
  remove(projectId: string, userId: string): Promise<void>;
  listForProject(projectId: string): Promise<(ProjectAssignee & { user: { id: string; email: string; name: string; role: string } })[]>;
  listForUser(userId: string): Promise<ProjectAssignee[]>;
}
