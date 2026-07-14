export type ActivityAction = 'CREATE' | 'UPDATE' | 'DELETE';
export type ActivityEntityType = 'CLIENT' | 'PROJECT' | 'TASK' | 'INVOICE';

export interface ActivityLog {
  id: string;
  actorId: string;
  actorName: string;
  action: ActivityAction;
  entityType: ActivityEntityType;
  entityId: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  timestamp: Date;
}

export interface RecordActivityInput {
  actorId: string;
  actorName: string;
  action: ActivityAction;
  entityType: ActivityEntityType;
  entityId: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
}
