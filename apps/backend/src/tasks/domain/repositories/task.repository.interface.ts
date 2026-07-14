import { Task, TaskStatus, Priority } from '@prisma/client';

export interface ListTasksFilter {
  projectId?: string;
  status?: TaskStatus;
  assigneeId?: string;
  priority?: Priority;
  search?: string;
  page: number;
  limit: number;
}

export interface ListTasksResult {
  items: (Task & { assignee?: { id: string; name: string; email: string } | null; project?: { id: string; name: string } | null })[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ITaskRepository {
  findById(id: string): Promise<Task | null>;
  list(filter: ListTasksFilter): Promise<ListTasksResult>;
  create(input: {
    projectId: string;
    title: string;
    description?: string | null;
    status?: TaskStatus;
    priority?: Priority;
    assigneeId?: string | null;
    dueDate?: Date | null;
  }): Promise<Task>;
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
  ): Promise<Task>;
  remove(id: string): Promise<void>;
}
