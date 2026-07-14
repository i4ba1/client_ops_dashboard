'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Spinner } from '../../components/ui/Spinner';
import { useClients, useCreateInvoice, useProjects } from '../../lib/hooks';
import { formatMoney } from './_format';

const lineItemSchema = z.object({
  description: z.string().min(1, 'Required').max(500),
  quantity: z.coerce.number().int().positive('Must be > 0'),
  unitPrice: z.coerce.number().min(0, 'Must be >= 0'),
});

const schema = z.object({
  clientId: z.string().uuid('Pick a client'),
  projectId: z.string().optional().or(z.literal('')),
  dueDate: z.string().min(1, 'Required'),
  taxRate: z.coerce.number().min(0).max(1).default(0),
  notes: z.string().max(2000).optional().or(z.literal('')),
  lineItems: z.array(lineItemSchema).min(1, 'At least one line item'),
});

type FormValues = z.infer<typeof schema>;

export function InvoiceForm({ onSuccess }: { onSuccess?: () => void }) {
  const router = useRouter();
  const create = useCreateInvoice();
  const [error, setError] = useState<string | null>(null);
  const clients = useClients({ limit: 100 });
  const projects = useProjects({ limit: 100 });

  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      clientId: '',
      projectId: '',
      dueDate: '',
      taxRate: 0,
      notes: '',
      lineItems: [{ description: '', quantity: 1, unitPrice: 0 }],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'lineItems' });
  const values = watch();

  // Live preview of server-side totals — same formula the BE uses.
  const subtotal = values.lineItems.reduce(
    (sum, li) => sum + (Number(li.quantity) || 0) * (Number(li.unitPrice) || 0),
    0,
  );
  const tax = Math.round(subtotal * (Number(values.taxRate) || 0) * 100) / 100;
  const total = Math.round((subtotal + tax) * 100) / 100;

  if (clients.isLoading || projects.isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <Spinner /> Loading…
      </div>
    );
  }

  async function onSubmit(values: FormValues) {
    setError(null);
    try {
      const inv = await create.mutateAsync({
        clientId: values.clientId,
        projectId: values.projectId || undefined,
        dueDate: new Date(values.dueDate).toISOString(),
        taxRate: values.taxRate,
        notes: values.notes || undefined,
        lineItems: values.lineItems,
      });
      onSuccess?.();
      if (!onSuccess) router.push(`/invoices/${inv.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Create failed');
    }
  }

  const clientOptions = (clients.data?.items ?? []).map((c) => ({ value: c.id, label: c.name }));
  const projectOptions = [
    { value: '', label: 'No project' },
    ...(projects.data?.items ?? []).map((p) => ({
      value: p.id,
      label: `${p.name}${p.client ? ` (${p.client.name})` : ''}`,
    })),
  ];

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      {error ? (
        <div role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <Select id="clientId" label="Client" options={clientOptions} required {...register('clientId')} error={errors.clientId?.message} />
        <Select id="projectId" label="Project (optional)" options={projectOptions} {...register('projectId')} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Input id="dueDate" type="date" label="Due date" required {...register('dueDate')} error={errors.dueDate?.message} />
        <Input
          id="taxRate"
          type="number"
          step="0.01"
          min="0"
          max="1"
          label="Tax rate (0–1, e.g. 0.07 for 7%)"
          {...register('taxRate', { valueAsNumber: true })}
          error={errors.taxRate?.message}
        />
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <label className="text-sm font-medium text-slate-700">Line items</label>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => append({ description: '', quantity: 1, unitPrice: 0 })}
          >
            <Plus className="h-3.5 w-3.5" /> Add line
          </Button>
        </div>
        <div className="space-y-2">
          {fields.map((f, idx) => (
            <div key={f.id} className="grid grid-cols-12 items-end gap-2">
              <div className="col-span-6">
                <Input
                  placeholder="Description"
                  {...register(`lineItems.${idx}.description`)}
                  error={errors.lineItems?.[idx]?.description?.message}
                />
              </div>
              <div className="col-span-2">
                <Input
                  type="number"
                  min="1"
                  step="1"
                  placeholder="Qty"
                  {...register(`lineItems.${idx}.quantity`, { valueAsNumber: true })}
                  error={errors.lineItems?.[idx]?.quantity?.message}
                />
              </div>
              <div className="col-span-3">
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Unit price"
                  {...register(`lineItems.${idx}.unitPrice`, { valueAsNumber: true })}
                  error={errors.lineItems?.[idx]?.unitPrice?.message}
                />
              </div>
              <div className="col-span-1">
                {fields.length > 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => remove(idx)}
                    aria-label="Remove line"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
        {errors.lineItems?.message ? (
          <p className="mt-1 text-xs text-red-600">{errors.lineItems.message}</p>
        ) : null}
      </div>

      <div>
        <label htmlFor="notes" className="mb-1 block text-sm font-medium text-slate-700">Notes</label>
        <textarea
          id="notes"
          rows={2}
          className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200"
          {...register('notes')}
        />
      </div>

      <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-right text-sm">
        <div className="text-slate-500">Subtotal <span className="ml-3 font-mono text-slate-900">{formatMoney(subtotal)}</span></div>
        <div className="text-slate-500">Tax <span className="ml-3 font-mono text-slate-900">{formatMoney(tax)}</span></div>
        <div className="mt-1 text-base font-semibold text-slate-900">Total <span className="ml-3 font-mono">{formatMoney(total)}</span></div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="submit" loading={isSubmitting || create.isPending}>
          Create invoice
        </Button>
      </div>
    </form>
  );
}
