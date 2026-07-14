'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Table, THead, TBody, TR, TH, TD, EmptyState } from '../../components/ui/Table';
import { StatusBadge, Badge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { Modal } from '../../components/ui/Modal';
import { TaskForm } from './TaskForm';
import {
  useTasks,
  useDeleteTask,
  useAuth,
} from '../../lib/hooks';
import type { TaskListParams } from '../../lib/hooks';
import { useToast } from '../../contexts/ToastContext';

const STATUS_OPTIONS = [
  { value: '', label: 'Any status' },
  { value: 'TODO', label: 'To do' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'REVIEW', label: 'Review' },
  { value: 'DONE', label: 'Done' },
];

const PRIORITY_OPTIONS = [
  { value: '', label: 'Any priority' },
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
];

export function TaskList({ projectId, embedded = false }: { projectId?: string; embedded?: boolean }) {
  const router = useRouter();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const toast = useToast();

  const [params, setParams] = useState<TaskListParams>({ page: 1, limit: 20, projectId });
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data, isLoading, isError, error } = useTasks(params);
  const remove = useDeleteTask();

  async function onDelete() {
    if (!deleteId) return;
    try {
      await remove.mutateAsync(deleteId);
      toast.push('Task deleted', 'success');
      setDeleteId(null);
    } catch (e) {
      toast.push(e instanceof Error ? e.message : 'Delete failed', 'error');
    }
  }

  return (
    <div className={embedded ? '' : 'space-y-4'}>
      {!embedded ? (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">Tasks</h1>
            <p className="text-sm text-slate-500">All tasks across projects.</p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> New task
          </Button>
        </div>
      ) : (
        <div className="mb-2 flex justify-end">
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> New task
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Select
          options={STATUS_OPTIONS}
          value={params.status ?? ''}
          onChange={(e) => setParams((p) => ({ ...p, page: 1, status: (e.target.value || undefined) as TaskListParams['status'] }))}
        />
        <Select
          options={PRIORITY_OPTIONS}
          value={params.priority ?? ''}
          onChange={(e) => setParams((p) => ({ ...p, page: 1, priority: (e.target.value || undefined) as TaskListParams['priority'] }))}
        />
        {!projectId ? (
          <Button variant="secondary" onClick={() => setParams((p) => ({ ...p, page: 1 }))}>
            Refresh
          </Button>
        ) : null}
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner /> Loading tasks…</div>
      ) : isError ? (
        <EmptyState title="Failed to load tasks" hint={error instanceof Error ? error.message : 'Unknown error'} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No tasks here yet"
          hint="Add a task to get started."
          action={<Button onClick={() => setCreateOpen(true)}>Create a task</Button>}
        />
      ) : (
        <Table>
          <THead>
            <TR>
              <TH>Title</TH>
              {!projectId ? <TH>Project</TH> : null}
              <TH>Status</TH>
              <TH>Priority</TH>
              <TH>Assignee</TH>
              <TH>Due</TH>
              {isAdmin ? <TH></TH> : null}
            </TR>
          </THead>
          <TBody>
            {data.items.map((t) => (
              <TR key={t.id}>
                <TD className="font-medium text-slate-900">
                  {projectId ? (
                    <span>{t.title}</span>
                  ) : (
                    <Link href={`/projects/${t.projectId}`} className="hover:underline">
                      {t.title}
                    </Link>
                  )}
                </TD>
                {!projectId ? <TD>{t.project?.name ?? '—'}</TD> : null}
                <TD><StatusBadge status={t.status} /></TD>
                <TD><Badge tone={t.priority === 'HIGH' ? 'red' : t.priority === 'MEDIUM' ? 'amber' : 'slate'}>{t.priority}</Badge></TD>
                <TD>{t.assignee?.name ?? '—'}</TD>
                <TD>{t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '—'}</TD>
                {isAdmin ? (
                  <TD>
                    <button
                      type="button"
                      onClick={() => setDeleteId(t.id)}
                      className="text-slate-400 hover:text-red-600"
                      aria-label="Delete task"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </TD>
                ) : null}
              </TR>
            ))}
          </TBody>
        </Table>
      )}

      {data && data.totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{data.total} total · page {data.page} of {data.totalPages}</span>
          <div className="flex gap-1">
            <Button variant="secondary" disabled={data.page <= 1} onClick={() => setParams((p) => ({ ...p, page: p.page! - 1 }))}>Prev</Button>
            <Button variant="secondary" disabled={data.page >= data.totalPages} onClick={() => setParams((p) => ({ ...p, page: p.page! + 1 }))}>Next</Button>
          </div>
        </div>
      ) : null}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New task">
        <TaskForm defaultProjectId={projectId} onSuccess={() => setCreateOpen(false)} />
      </Modal>

      <Modal
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        title="Delete this task?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteId(null)}>Cancel</Button>
            <Button variant="danger" loading={remove.isPending} onClick={onDelete}>Delete</Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">This cannot be undone.</p>
      </Modal>
    </div>
  );
}
