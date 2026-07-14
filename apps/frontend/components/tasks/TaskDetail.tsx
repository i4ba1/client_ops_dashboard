'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Trash2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Spinner } from '../ui/Spinner';
import { ActivityFeed } from '../activity/ActivityFeed';
import { useDeleteTask, useUpdateTask, useUsers } from '../../lib/hooks';
import { useToast } from '../../contexts/ToastContext';
import { ApiError } from '../../lib/api-client';
import { cn } from '../../lib/utils';
import type { Priority, Task, TaskStatus } from '../../lib/types';

const STATUS_OPTIONS = [
  { value: 'TODO', label: 'To do' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'REVIEW', label: 'Review' },
  { value: 'DONE', label: 'Done' },
];

const PRIORITY_OPTIONS = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
];

const editSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().max(5000).optional().or(z.literal('')),
  status: z.enum(['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE']),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  assigneeId: z.string().optional().or(z.literal('')),
  dueDate: z.string().optional().or(z.literal('')),
});

type EditValues = z.infer<typeof editSchema>;

interface TaskDetailProps {
  task: Task;
  onChanged?: () => void;
  onDeleted?: () => void;
}

export function TaskDetail({ task, onChanged, onDeleted }: TaskDetailProps) {
  const toast = useToast();
  const update = useUpdateTask(task.id);
  const remove = useDeleteTask();
  const users = useUsers();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      title: task.title,
      description: task.description ?? '',
      status: task.status as TaskStatus,
      priority: task.priority as Priority,
      assigneeId: task.assigneeId ?? '',
      dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '',
    },
  });

  const userOptions = [
    { value: '', label: 'Unassigned' },
    ...(users.data ?? []).map((u) => ({ value: u.id, label: u.name })),
  ];

  async function onSubmit(values: EditValues) {
    try {
      await update.mutateAsync({
        title: values.title,
        description: values.description || undefined,
        status: values.status,
        priority: values.priority,
        assigneeId: values.assigneeId || undefined,
        dueDate: values.dueDate || undefined,
      });
      toast.push('Task updated', 'success');
      onChanged?.();
    } catch (e) {
      toast.push(e instanceof ApiError ? e.message : 'Update failed', 'error');
    }
  }

  async function onDelete() {
    try {
      await remove.mutateAsync(task.id);
      toast.push('Task deleted', 'success');
      onDeleted?.();
    } catch (e) {
      toast.push(e instanceof ApiError ? e.message : 'Delete failed', 'error');
    }
  }

  return (
    <div className="space-y-3">
      <Input
        id="t-title"
        label="Title"
        required
        {...register('title')}
        error={errors.title?.message}
      />
      <div>
        <label htmlFor="t-desc" className="mb-1 block text-sm font-medium text-slate-700">
          Description
        </label>
        <textarea
          id="t-desc"
          rows={3}
          className={cn(
            'block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200',
          errors.description && 'border-red-300',
          )}
          {...register('description')}
        />
        {errors.description ? <p className="mt-1 text-xs text-red-600">{errors.description.message}</p> : null}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Select id="t-status" label="Status" options={STATUS_OPTIONS} {...register('status')} />
        <Select id="t-priority" label="Priority" options={PRIORITY_OPTIONS} {...register('priority')} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Select id="t-assignee" label="Assignee" options={userOptions} {...register('assigneeId')} />
        <Input id="t-due" type="date" label="Due date" {...register('dueDate')} />
      </div>

      <div className="flex items-center justify-between border-t border-slate-200 pt-3">
        <Button
          variant="danger"
          size="sm"
          onClick={() => setConfirmDelete(true)}
          type="button"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete
        </Button>
        <Button
          type="submit"
          size="sm"
          loading={isSubmitting || update.isPending}
          disabled={!isDirty}
          onClick={handleSubmit(onSubmit)}
        >
          Save
        </Button>
      </div>

      {confirmDelete ? (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm">
          <p className="mb-2 text-red-800">Delete this task? This cannot be undone.</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" loading={remove.isPending} onClick={onDelete}>
              Delete
            </Button>
          </div>
        </div>
      ) : null}

      {users.isLoading ? <div className="text-xs text-slate-400"><Spinner /> Loading users…</div> : null}

      <details className="mt-2">
        <summary className="cursor-pointer text-xs uppercase tracking-wide text-slate-400 hover:text-slate-600">
          Activity
        </summary>
        <div className="mt-2 max-h-64 overflow-y-auto">
          <ActivityFeed entityId={task.id} fetcher="task" />
        </div>
      </details>
    </div>
  );
}
