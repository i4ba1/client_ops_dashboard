'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Plus, UserMinus, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Spinner } from '../../components/ui/Spinner';
import { StatusBadge } from '../../components/ui/Badge';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { ActivityFeed } from '../activity/ActivityFeed';
import { TaskList } from '../tasks/TaskList';
import { KanbanBoard } from '../tasks/KanbanBoard';
import {
  useProject,
  useProjectAssignees,
  useUsers,
  useAssignUser,
  useUnassignUser,
  useAuth,
} from '../../lib/hooks';
import { useToast } from '../../contexts/ToastContext';
import { ApiError } from '../../lib/api-client';

export function ProjectDetail({ id }: { id: string }) {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const { data: project, isLoading, isError, error } = useProject(id);
  const { data: assignees, isLoading: assigneesLoading } = useProjectAssignees(id);
  const users = useUsers();
  const assign = useAssignUser();
  const unassign = useUnassignUser();
  const [assignOpen, setAssignOpen] = useState(false);
  const [userId, setUserId] = useState('');

  if (isLoading) {
    return <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner /> Loading project…</div>;
  }
  if (isError) {
    return (
      <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
        {error instanceof ApiError ? error.message : 'Failed to load project'}
      </div>
    );
  }
  if (!project) return null;

  const assignedIds = new Set((assignees ?? []).map((a) => a.userId));
  const userOptions = (users.data ?? [])
    .filter((u) => !assignedIds.has(u.id))
    .map((u) => ({ value: u.id, label: `${u.name} (${u.role.toLowerCase()})` }));

  async function onAssign() {
    if (!userId) return;
    try {
      await assign.mutateAsync({ projectId: id, userId });
      toast.push('Staff assigned', 'success');
      setUserId('');
      setAssignOpen(false);
    } catch (e) {
      toast.push(e instanceof Error ? e.message : 'Assign failed', 'error');
    }
  }

  async function onUnassign(uid: string) {
    try {
      await unassign.mutateAsync({ projectId: id, userId: uid });
      toast.push('Removed from project', 'success');
    } catch (e) {
      toast.push(e instanceof Error ? e.message : 'Unassign failed', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/projects"
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to projects
        </Link>
      </div>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{project.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <StatusBadge status={project.status} />
            {project.client ? (
              <Link href={`/clients/${project.client.id}`} className="hover:underline">
                {project.client.name}
              </Link>
            ) : null}
            {project.startDate ? <span>· Started {new Date(project.startDate).toLocaleDateString()}</span> : null}
            {project.dueDate ? <span>· Due {new Date(project.dueDate).toLocaleDateString()}</span> : null}
          </div>
          {project.description ? (
            <p className="mt-2 max-w-2xl text-sm text-slate-600">{project.description}</p>
          ) : null}
        </div>
      </header>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-700">Assignees</h2>
          {isAdmin ? (
            <Button variant="secondary" onClick={() => setAssignOpen(true)} disabled={userOptions.length === 0}>
              <Plus className="h-3.5 w-3.5" /> Assign staff
            </Button>
          ) : null}
        </div>
        {assigneesLoading ? (
          <Spinner />
        ) : (assignees ?? []).length === 0 ? (
          <div className="rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-500">
            No one assigned to this project yet.
          </div>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {(assignees ?? []).map((a) => (
              <li
                key={a.userId}
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-sm"
              >
                <span className="text-slate-700">{a.user.name}</span>
                <span className="text-xs text-slate-400">({a.user.role.toLowerCase()})</span>
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => onUnassign(a.userId)}
                    className="text-slate-400 hover:text-red-600"
                    aria-label={`Unassign ${a.user.name}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-slate-700">Board</h2>
        <KanbanBoard projectId={id} canCreate={isAdmin} />
        <details className="mt-4 text-sm text-slate-500">
          <summary className="cursor-pointer select-none text-xs uppercase tracking-wide text-slate-400">
            Show table view
          </summary>
          <div className="mt-2">
            <TaskList projectId={id} embedded />
          </div>
        </details>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-slate-700">Activity</h2>
        <ActivityFeed entityId={id} fetcher="project" />
      </section>

      <Modal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Assign staff to project"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAssignOpen(false)}>
              Cancel
            </Button>
            <Button onClick={onAssign} loading={assign.isPending} disabled={!userId}>
              Assign
            </Button>
          </>
        }
      >
        <Select
          id="userId"
          label="User"
          options={userOptions}
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          placeholder="Select a user…"
        />
      </Modal>
    </div>
  );
}
