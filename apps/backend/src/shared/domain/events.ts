/**
 * Cross-cutting domain events. Use cases emit these via `IEventPublisher`;
 * the notifications module and the activity-log module subscribe. This
 * keeps use cases free of side-effecting imports (NotificationsService,
 * ActivityLogService) — a single new listener can be added without
 * touching the use case that produces the event.
 */
export type DomainEvent =
  | { type: 'client.created'; payload: { clientId: string; clientName: string; actorId: string } }
  | { type: 'client.updated'; payload: { clientId: string; actorId: string } }
  | { type: 'client.archived'; payload: { clientId: string; actorId: string } }
  | { type: 'project.created'; payload: { projectId: string; projectName: string; clientId: string; actorId: string } }
  | { type: 'project.updated'; payload: { projectId: string; actorId: string } }
  | { type: 'task.created'; payload: { taskId: string; taskTitle: string; projectId: string; actorId: string } }
  | { type: 'task.status.changed'; payload: { taskId: string; from: string; to: string; taskTitle: string; projectName: string; actorName: string } }
  | { type: 'task.overdue'; payload: { taskId: string; taskTitle: string; projectName: string; dueDate: Date } }
  | { type: 'invoice.created'; payload: { invoiceId: string; invoiceNumber: string; clientId: string; clientName: string; total: number; actorId: string } }
  | { type: 'invoice.updated'; payload: { invoiceId: string; actorId: string } }
  | { type: 'invoice.overdue'; payload: { invoiceId: string; invoiceNumber: string; clientName: string; total: number; dueDate: Date } }
  | { type: 'invoice.paid'; payload: { invoiceId: string; invoiceNumber: string; total: number; actorId: string } };

export interface IEventPublisher {
  publish(event: DomainEvent): Promise<void>;
  publishAsync(event: DomainEvent): void;
}
