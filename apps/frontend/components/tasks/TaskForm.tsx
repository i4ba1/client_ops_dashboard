'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { useCreateTask, useProjects, useUsers } from '../../lib/hooks';
import { Spinner } from '../../components/ui/Spinner';
import type { Task } from '../../lib/types';

const STATUS = [
  { value: 'TODO', label: 'To do' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'REVIEW', label: 'Review' },
  { value: 'DONE', label: 'Done' },
];

const PRIORITY = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
];

const schema = z.object({
  projectId: z.string().uuid('Pick a project'),
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().max(5000).optional().or(z.literal('')),
  status: z.enum(['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE']).default('TODO'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('MEDIUM'),
  assigneeId: z.string().optional().or(z.literal('')),
  dueDate: z.string().optional().or(z.literal('')),
});

type FormValues = z.infer<typeof schema>;

export function TaskForm({
  task,
  defaultProjectId,
  onSuccess,
}: {
  task?: Task;
  defaultProjectId?: string;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const create = useCreateTask();
  const [error, setError] = useState<string | null>(null);

  const projects = useProjects({ limit: 100 });
  const users = useUsers();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      projectId: task?.projectId ?? defaultProjectId ?? '',
      title: task?.title ?? '',
      description: task?.description ?? '',
      status: (task?.status as FormValues['status']) ?? 'TODO',
      priority: (task?.priority as FormValues['priority']) ?? 'MEDIUM',
      assigneeId: task?.assigneeId ?? '',
      dueDate: task?.dueDate ? task.dueDate.slice(0, 10) : '',
    },
  });

  if (projects.isLoading || users.isLoading) {
    return <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner /> Loading…</div>;
  }

  const projectOptions = (projects.data?.items ?? []).map((p) => ({ value: p.id, label: p.name }));
  const userOptions = [
    { value: '', label: 'Unassigned' },
    ...(users.data ?? []).map((u) => ({ value: u.id, label: u.name })),
  ];

  async function onSubmit(values: FormValues) {
    setError(null);
    try {
      await create.mutateAsync({
        projectId: values.projectId,
        title: values.title,
        description: values.description || undefined,
        status: values.status,
        priority: values.priority,
        assigneeId: values.assigneeId || undefined,
        dueDate: values.dueDate || undefined,
      });
      onSuccess?.();
      if (!onSuccess) router.push(`/projects/${values.projectId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed');
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      {error ? (
        <div role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      ) : null}

      <Select
        id="projectId"
        label="Project"
        options={projectOptions}
        required
        disabled={!!defaultProjectId}
        {...register('projectId')}
        error={errors.projectId?.message}
      />
      <Input id="title" label="Title" required {...register('title')} error={errors.title?.message} />
      <div>
        <label htmlFor="description" className="mb-1 block text-sm font-medium text-slate-700">Description</label>
        <textarea
          id="description"
          rows={3}
          className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200"
          {...register('description')}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Select id="status" label="Status" options={STATUS} {...register('status')} />
        <Select id="priority" label="Priority" options={PRIORITY} {...register('priority')} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Select id="assigneeId" label="Assignee" options={userOptions} {...register('assigneeId')} />
        <Input id="dueDate" type="date" label="Due date" {...register('dueDate')} />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="submit" loading={isSubmitting || create.isPending}>
          {task ? 'Save changes' : 'Create task'}
        </Button>
      </div>
    </form>
  );
}
