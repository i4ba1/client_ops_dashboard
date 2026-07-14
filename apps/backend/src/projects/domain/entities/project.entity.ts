import { Project, ProjectStatus, ProjectAssignee, User, Task } from '@prisma/client';

export interface ProjectWithCounts extends Project {
  _count?: {
    tasks: number;
    assignees: number;
  };
}

export interface AssigneeWithUser extends ProjectAssignee {
  user: Pick<User, 'id' | 'email' | 'name' | 'role'>;
}

export interface ProjectListItem extends Project {
  client?: { id: string; name: string } | null;
  _count?: { tasks: number; assignees: number };
}

export type { ProjectStatus };
