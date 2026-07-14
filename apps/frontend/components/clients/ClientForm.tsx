'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { useCreateClient, useUpdateClient } from '../../lib/hooks';
import type { Client } from '../../lib/types';

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PAUSED', label: 'Paused' },
  { value: 'ARCHIVED', label: 'Archived' },
];

const schema = z.object({
  name: z.string().min(1, 'Name is required').max(200),
  company: z.string().max(200).optional().or(z.literal('')),
  email: z.string().email('Invalid email'),
  phone: z.string().max(40).optional().or(z.literal('')),
  status: z.enum(['ACTIVE', 'PAUSED', 'ARCHIVED']).default('ACTIVE'),
  notes: z.string().max(2000).optional().or(z.literal('')),
});

type FormValues = z.infer<typeof schema>;

export function ClientForm({ client, onSuccess }: { client?: Client; onSuccess?: () => void }) {
  const router = useRouter();
  const create = useCreateClient();
  const update = useUpdateClient(client?.id ?? '');
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: client?.name ?? '',
      company: client?.company ?? '',
      email: client?.email ?? '',
      phone: client?.phone ?? '',
      status: (client?.status as FormValues['status']) ?? 'ACTIVE',
      notes: client?.notes ?? '',
    },
  });

  async function onSubmit(values: FormValues) {
    setError(null);
    const payload = {
      ...values,
      company: values.company || undefined,
      phone: values.phone || undefined,
      notes: values.notes || undefined,
    };
    try {
      if (client) {
        await update.mutateAsync(payload);
      } else {
        await create.mutateAsync(payload);
      }
      onSuccess?.();
      if (!onSuccess) router.push('/clients');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed');
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      {error ? (
        <div role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <Input
        id="name"
        label="Name"
        required
        {...register('name')}
        error={errors.name?.message}
      />
      <Input
        id="company"
        label="Company"
        {...register('company')}
        error={errors.company?.message}
      />
      <Input
        id="email"
        type="email"
        label="Email"
        required
        {...register('email')}
        error={errors.email?.message}
      />
      <Input
        id="phone"
        label="Phone"
        {...register('phone')}
        error={errors.phone?.message}
      />
      <Select
        id="status"
        label="Status"
        options={STATUS_OPTIONS}
        {...register('status')}
        error={errors.status?.message}
      />
      <div>
        <label htmlFor="notes" className="mb-1 block text-sm font-medium text-slate-700">
          Notes
        </label>
        <textarea
          id="notes"
          rows={3}
          className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200"
          {...register('notes')}
        />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="submit" loading={isSubmitting || create.isPending || update.isPending}>
          {client ? 'Save changes' : 'Create client'}
        </Button>
      </div>
    </form>
  );
}
