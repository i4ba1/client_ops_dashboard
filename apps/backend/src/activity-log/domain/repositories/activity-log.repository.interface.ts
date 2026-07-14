import { ActivityLog, RecordActivityInput } from '../entities/activity-log.entity';

export interface ActivityLogPage {
  items: ActivityLog[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IActivityLogRepository {
  record(input: RecordActivityInput): Promise<ActivityLog>;
  findForEntity(entityType: string, entityId: string, page: number, limit: number): Promise<ActivityLogPage>;
  findRecent(limit: number): Promise<ActivityLog[]>;
}
