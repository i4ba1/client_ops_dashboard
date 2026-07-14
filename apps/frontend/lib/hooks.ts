'use client';

import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
  type UseQueryResult,
} from '@tanstack/react-query';
import { api } from './api-client';
import type {
  Client,
  Paged,
  Project,
  Task,
  ActivityLogEntry,
  ProjectAssignee,
  Invoice,
  InvoiceLineItem,
  InvoiceStatus,
  UserRef,
} from './types';

export { useAuth } from '../contexts/AuthContext';

// Cast through `unknown` to escape the strongly-typed param interface. TanStack
// Query treats queryKey tuples as opaque; the runtime semantics are unchanged.
type K = readonly unknown[];
const asKey = (...args: unknown[]): K => args as unknown as K;

export const queryKeys = {
  clients: (params: any): K => asKey('clients', params),
  client: (id: string): K => asKey('client', id),
  clientActivity: (id: string): K => asKey('client-activity', id),
  projects: (params: any): K => asKey('projects', params),
  project: (id: string): K => asKey('project', id),
  projectActivity: (id: string): K => asKey('project-activity', id),
  projectAssignees: (id: string): K => asKey('project-assignees', id),
  tasks: (params: any): K => asKey('tasks', params),
  task: (id: string): K => asKey('task', id),
  taskActivity: (id: string): K => asKey('task-activity', id),
  users: (): K => asKey('users'),
  invoices: (params: object): K => asKey('invoices', params),
  invoice: (id: string): K => asKey('invoice', id),
  invoiceActivity: (id: string): K => asKey('invoice-activity', id),
};

interface ActivityPage {
  items: ActivityLogEntry[];
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
}

// ----- Clients ---------------------------------------------------------------

export interface ClientListParams {
  search?: string;
  status?: 'ACTIVE' | 'PAUSED' | 'ARCHIVED';
  sortBy?: 'name' | 'createdAt' | 'updatedAt';
  sortDir?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export function useClients(params: ClientListParams) {
  return useQuery<Paged<Client>, Error, Paged<Client>>({
    queryKey: queryKeys.clients(params),
    queryFn: () => api.get<Paged<Client>>(`/clients?${buildQuery(params)}`),
    placeholderData: keepPreviousData,
  });
}

export function useClient(id: string | undefined) {
  return useQuery({
    queryKey: id ? queryKeys.client(id) : ['client', 'none'],
    queryFn: () => api.get<{ data: Client }>(`/clients/${id}`).then((r) => r.data),
    enabled: !!id,
  });
}

export function useClientActivity(id: string | undefined) {
  return useQuery({
    queryKey: id ? queryKeys.clientActivity(id) : ['client-activity', 'none'],
    queryFn: () => api.get<ActivityPage>(`/clients/${id}/activity`),
    enabled: !!id,
  });
}

export interface CreateClientInput {
  name: string;
  company?: string;
  email: string;
  phone?: string;
  status?: 'ACTIVE' | 'PAUSED' | 'ARCHIVED';
  notes?: string;
}

export function useCreateClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateClientInput) =>
      api.post<{ data: { value: Client } }>('/clients', input).then((r) => r.data.value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['clients'] });
    },
  });
}

export function useUpdateClient(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<CreateClientInput>) =>
      api.patch<{ data: { value: Client } }>(`/clients/${id}`, input).then((r) => r.data.value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['clients'] });
      qc.invalidateQueries({ queryKey: queryKeys.client(id) });
    },
  });
}

export function useArchiveClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.delete<{ data: { value: Client } }>(`/clients/${id}`).then((r) => r.data.value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['clients'] });
    },
  });
}

// ----- Projects --------------------------------------------------------------

export interface ProjectListParams {
  clientId?: string;
  status?: 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED';
  assigneeId?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export function useProjects(params: ProjectListParams) {
  return useQuery<Paged<Project>, Error, Paged<Project>>({
    queryKey: queryKeys.projects(params),
    queryFn: () => api.get<Paged<Project>>(`/projects?${buildQuery(params)}`),
    placeholderData: keepPreviousData,
  });
}

export function useProject(id: string | undefined) {
  return useQuery({
    queryKey: id ? queryKeys.project(id) : ['project', 'none'],
    queryFn: () => api.get<{ data: Project }>(`/projects/${id}`).then((r) => r.data),
    enabled: !!id,
  });
}

export function useProjectActivity(id: string | undefined) {
  return useQuery({
    queryKey: id ? queryKeys.projectActivity(id) : ['project-activity', 'none'],
    queryFn: () => api.get<ActivityPage>(`/projects/${id}/activity`),
    enabled: !!id,
  });
}

export function useProjectAssignees(id: string | undefined) {
  return useQuery({
    queryKey: id ? queryKeys.projectAssignees(id) : ['project-assignees', 'none'],
    queryFn: () => api.get<{ data: ProjectAssignee[] }>(`/projects/${id}/assignees`).then((r) => r.data),
    enabled: !!id,
  });
}

export interface CreateProjectInput {
  clientId: string;
  name: string;
  description?: string;
  status?: 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED';
  startDate?: string;
  dueDate?: string;
  assigneeIds?: string[];
}

export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateProjectInput) =>
      api.post<{ data: { value: Project } }>('/projects', input).then((r) => r.data.value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects'] });
    },
  });
}

export function useUpdateProject(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<CreateProjectInput>) =>
      api.patch<{ data: { value: Project } }>(`/projects/${id}`, input).then((r) => r.data.value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: queryKeys.project(id) });
    },
  });
}

export function useAssignUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, userId }: { projectId: string; userId: string }) =>
      api.post(`/projects/${projectId}/assignees`, { userId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project-assignees'] });
    },
  });
}

export function useUnassignUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, userId }: { projectId: string; userId: string }) =>
      api.delete(`/projects/${projectId}/assignees/${userId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project-assignees'] });
    },
  });
}

// ----- Tasks -----------------------------------------------------------------

export interface TaskListParams {
  projectId?: string;
  status?: 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'DONE';
  assigneeId?: string;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH';
  search?: string;
  page?: number;
  limit?: number;
}

export function useTasks(params: TaskListParams) {
  return useQuery<Paged<Task>, Error, Paged<Task>>({
    queryKey: queryKeys.tasks(params),
    queryFn: () => api.get<Paged<Task>>(`/tasks?${buildQuery(params)}`),
    placeholderData: keepPreviousData,
  });
}

export function useTask(id: string | undefined) {
  return useQuery({
    queryKey: id ? queryKeys.task(id) : ['task', 'none'],
    queryFn: () => api.get<{ data: Task }>(`/tasks/${id}`).then((r) => r.data),
    enabled: !!id,
  });
}

export function useTaskActivity(id: string | undefined) {
  return useQuery({
    queryKey: id ? queryKeys.taskActivity(id) : ['task-activity', 'none'],
    queryFn: () => api.get<ActivityPage>(`/tasks/${id}/activity`),
    enabled: !!id,
  });
}

export interface CreateTaskInput {
  projectId: string;
  title: string;
  description?: string;
  status?: 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'DONE';
  priority?: 'LOW' | 'MEDIUM' | 'HIGH';
  assigneeId?: string;
  dueDate?: string;
}

export function useCreateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateTaskInput) =>
      api.post<{ data: { value: Task } }>('/tasks', input).then((r) => r.data.value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
}

export function useUpdateTask(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<CreateTaskInput>) =>
      api.patch<{ data: { value: Task } }>(`/tasks/${id}`, input).then((r) => r.data.value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: queryKeys.task(id) });
    },
  });
}

/**
 * Variant of useUpdateTask that takes the task id at call time. Use this
 * inside non-component scopes (e.g. event handlers in DnD loops) where
 * you can't call a hook conditionally per-id. Invalidates the whole
 * `tasks` family on success.
 */
export function usePatchTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; input: Partial<CreateTaskInput> }) =>
      api
        .patch<{ data: { value: Task } }>(`/tasks/${args.id}`, args.input)
        .then((r) => r.data.value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
}

export function useDeleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/tasks/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
}

// ----- Users (admin only) ----------------------------------------------------

export function useUsers() {
  return useQuery({
    queryKey: queryKeys.users(),
    queryFn: () => api.get<{ data: UserRef[] }>('/users').then((r) => r.data),
  });
}

// ----- Invoices -------------------------------------------------------------

export interface InvoiceListParams {
  clientId?: string;
  status?: InvoiceStatus;
  search?: string;
  page?: number;
  limit?: number;
}

export function useInvoices(params: InvoiceListParams) {
  return useQuery({
    queryKey: queryKeys.invoices(params),
    queryFn: () => api.get<Paged<Invoice>>(`/invoices?${buildQuery(params)}`),
    placeholderData: keepPreviousData,
  });
}

export function useInvoice(id: string | undefined) {
  return useQuery({
    queryKey: id ? queryKeys.invoice(id) : ['invoice', 'none'],
    queryFn: () => api.get<{ data: Invoice }>(`/invoices/${id}`).then((r) => r.data),
    enabled: !!id,
  });
}

export function useInvoiceActivity(id: string | undefined) {
  return useQuery({
    queryKey: id ? queryKeys.invoiceActivity(id) : ['invoice-activity', 'none'],
    queryFn: () => api.get<{ items: ActivityLogEntry[] }>(`/invoices/${id}/activity`),
    enabled: !!id,
  });
}

export interface CreateInvoiceLineItem {
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface CreateInvoiceInput {
  clientId: string;
  projectId?: string;
  dueDate: string;
  taxRate?: number;
  notes?: string;
  lineItems: CreateInvoiceLineItem[];
}

export function useCreateInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateInvoiceInput) =>
      api.post<{ data: { value: Invoice } }>('/invoices', input).then((r) => r.data.value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] });
    },
  });
}

export function useUpdateInvoice(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<{ status: InvoiceStatus; dueDate: string; notes: string }>) =>
      api.patch<{ data: { value: Invoice } }>(`/invoices/${id}`, input).then((r) => r.data.value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: queryKeys.invoice(id) });
    },
  });
}

/** Dev-only — manually triggers the overdue-job suite. */
export function useRunJobs() {
  return useMutation({
    mutationFn: () =>
      api.post<{ data: { overdueTasks: number; overdueInvoices: number; refreshedTokensDeleted: number } }>(
        '/invoices/__run-jobs',
      ).then((r) => r.data),
  });
}

// ----- helpers ---------------------------------------------------------------

function buildQuery(params: object): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return;
    sp.set(k, String(v));
  });
  const s = sp.toString();
  return s ? `?${s}` : '';
}
