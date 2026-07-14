export type Role = 'ADMIN' | 'STAFF';

export interface CurrentUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiErrorBody {
  success: false;
  error: { code: string; message: string; details?: unknown };
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export type ClientStatus = 'ACTIVE' | 'PAUSED' | 'ARCHIVED';
export interface Client {
  id: string;
  name: string;
  company: string | null;
  email: string;
  phone: string | null;
  status: ClientStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ProjectStatus = 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED';
export interface Project {
  id: string;
  clientId: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  startDate: string | null;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  client?: { id: string; name: string } | null;
  _count?: { tasks: number; assignees: number };
}

export interface ProjectAssignee {
  projectId: string;
  userId: string;
  user: { id: string; email: string; name: string; role: Role };
}

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'DONE';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface Task {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: Priority;
  assigneeId: string | null;
  dueDate: string | null;
  notifiedOverdue: boolean;
  createdAt: string;
  updatedAt: string;
  assignee?: { id: string; name: string; email: string } | null;
  project?: { id: string; name: string } | null;
}

export interface ActivityLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE';
  entityType: 'CLIENT' | 'PROJECT' | 'TASK' | 'INVOICE';
  entityId: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  timestamp: string;
}

export type InvoiceStatus = 'DRAFT' | 'SENT' | 'PAID' | 'OVERDUE';

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number; // number, not Decimal — for FE display
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  clientId: string;
  projectId: string | null;
  status: InvoiceStatus;
  subtotal: number;
  tax: number;
  total: number;
  dueDate: string;
  notes: string | null;
  notifiedOverdue: boolean;
  createdAt: string;
  updatedAt: string;
  lineItems: InvoiceLineItem[];
  client?: { id: string; name: string } | null;
}

export interface UserRef {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface LoginResponse {
  success: true;
  data: {
    accessToken: string;
    accessTokenExpiresAt: string;
    refreshToken: string;
    user: CurrentUser;
  };
}

export interface RefreshResponse {
  success: true;
  data: {
    accessToken: string;
    accessTokenExpiresAt: string;
    refreshToken: string;
  };
}
