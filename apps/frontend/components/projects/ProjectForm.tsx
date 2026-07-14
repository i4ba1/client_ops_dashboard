'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { useClients, useCreateProject, useUsers } from '../../lib/hooks';
import { Spinner } from '../../components/ui/Spinner';
import type { Project } from '../../lib/types';

const STATUS_OPTIONS = [
  { value: 'PLANNING', label: 'Planning' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'ON_HOLD', label: 'On hold' },
  { value: 'COMPLETED', label: 'Completed' },
];

const schema = z.object({
  clientId: z.string().uuid('Pick a client'),
  name: z.string().min(1, 'Name is required').max(200),
  description: z.string().max(5000).optional().or(z.literal('')),
  status: z.enum(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED']).default('PLANNING'),
  startDate: z.string().optional().or(z.literal('')),
  dueDate: z.string().optional().or(z.literal('')),
});

type FormValues = z.infer<typeof schema>;

export function ProjectForm({
  project,
  defaultClientId,
  onSuccess,
}: {
  project?: Project;
  defaultClientId?: string;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const create = useCreateProject();
  const [error, setError] = useState<string | null>(null);

  const clients = useClients({ limit: 100 });
  const users = useUsers();
  const userOptions = (users.data ?? []).map((u) => ({ value: u.id, label: u.name }));

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      clientId: project?.clientId ?? defaultClientId ?? '',
      name: project?.name ?? '',
      description: project?.description ?? '',
      status: (project?.status as FormValues['status']) ?? 'PLANNING',
      startDate: project?.startDate ? project.startDate.slice(0, 10) : '',
      dueDate: project?.dueDate ? project.dueDate.slice(0, 10) : '',
    },
  });

  async function onSubmit(values: FormValues) {
    setError(null);
    try {
      await create.mutateAsync({
        clientId: values.clientId,
        name: values.name,
        description: values.description || undefined,
        status: values.status,
        startDate: values.startDate || undefined,
        dueDate: values.dueDate || undefined,
      });
      onSuccess?.();
      if (!onSuccess) router.push('/projects');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed');
    }
  }

  if (clients.isLoading) {
    return <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner /> Loading…</div>;
  }

  const clientOptions = (clients.data?.items ?? []).map((c) => ({ value: c.id, label: c.name }));

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      {error ? (
        <div role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      ) : null}

      <Select
        id="clientId"
        label="Client"
        options={clientOptions}
        required
        {...register('clientId')}
        error={errors.clientId?.message}
      />
      <Input id="name" label="Project name" required {...register('name')} error={errors.name?.message} />
      <div>
        <label htmlFor="description" className="mb-1 block text-sm font-medium text-slate-700">
          Description
        </label>
        <textarea
          id="description"
          rows={3}
          className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200"
          {...register('description')}
        />
      </div>
      <Select id="status" label="Status" options={STATUS_OPTIONS} {...register('status')} />
      <div className="grid grid-cols-2 gap-2">
        <Input id="startDate" type="date" label="Start date" {...register('startDate')} />
        <Input id="dueDate" type="date" label="Due date" {...register('dueDate')} />
      </div>

      <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
        After creating, you can assign staff to this project from the project detail page.
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="submit" loading={isSubmitting || create.isPending}>
          {project ? 'Save changes' : 'Create project'}
        </Button>
      </div>
    </form>
  );
}
