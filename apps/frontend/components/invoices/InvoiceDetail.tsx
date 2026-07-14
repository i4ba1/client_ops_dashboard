'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Send, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Spinner } from '../../components/ui/Spinner';
import { StatusBadge } from '../../components/ui/Badge';
import { ActivityFeed } from '../activity/ActivityFeed';
import { useInvoice, useUpdateInvoice, useAuth } from '../../lib/hooks';
import { useToast } from '../../contexts/ToastContext';
import { ApiError } from '../../lib/api-client';
import { formatMoney } from './_format';

const STATUS_TRANSITIONS: Record<string, { next: 'SENT' | 'PAID' | 'DRAFT'; label: string; icon: typeof Send }[]> = {
  DRAFT: [{ next: 'SENT', label: 'Mark as sent', icon: Send }],
  SENT: [{ next: 'PAID', label: 'Mark as paid', icon: CheckCircle2 }],
  OVERDUE: [{ next: 'PAID', label: 'Mark as paid', icon: CheckCircle2 }],
  PAID: [],
};

export function InvoiceDetail({ id }: { id: string }) {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const { data: invoice, isLoading, isError, error } = useInvoice(id);
  const update = useUpdateInvoice(id);
  const [busyStatus, setBusyStatus] = useState<string | null>(null);

  if (isLoading) {
    return <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner /> Loading invoice…</div>;
  }
  if (isError) {
    return (
      <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
        {error instanceof ApiError ? error.message : 'Failed to load invoice'}
      </div>
    );
  }
  if (!invoice) return null;

  const transitions = STATUS_TRANSITIONS[invoice.status] ?? [];

  async function changeStatus(next: 'SENT' | 'PAID' | 'DRAFT') {
    setBusyStatus(next);
    try {
      await update.mutateAsync({ status: next });
      toast.push(`Status updated to ${next}`, 'success');
    } catch (e) {
      toast.push(e instanceof ApiError ? e.message : 'Update failed', 'error');
    } finally {
      setBusyStatus(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/invoices"
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to invoices
        </Link>
      </div>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-mono text-xl font-semibold text-slate-900">{invoice.invoiceNumber}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <StatusBadge status={invoice.status} />
            {invoice.client ? (
              <Link href={`/clients/${invoice.client.id}`} className="hover:underline">
                {invoice.client.name}
              </Link>
            ) : null}
            <span>· Due {new Date(invoice.dueDate).toLocaleDateString()}</span>
            {invoice.notifiedOverdue ? (
              <span className="rounded bg-red-50 px-1.5 py-0.5 text-xs text-red-700">overdue-notified</span>
            ) : null}
          </div>
        </div>
        {isAdmin && transitions.length > 0 ? (
          <div className="flex gap-2">
            {transitions.map((t) => {
              const Icon = t.icon;
              return (
                <Button
                  key={t.next}
                  size="sm"
                  variant={t.next === 'PAID' ? 'primary' : 'secondary'}
                  loading={busyStatus === t.next || update.isPending}
                  onClick={() => changeStatus(t.next)}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </Button>
              );
            })}
          </div>
        ) : null}
      </header>

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="mb-2 text-sm font-semibold text-slate-700">Line items</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-2 py-1">Description</th>
                <th className="px-2 py-1 text-right">Qty</th>
                <th className="px-2 py-1 text-right">Unit</th>
                <th className="px-2 py-1 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {invoice.lineItems.map((li) => (
                <tr key={li.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-2 py-1.5">{li.description}</td>
                  <td className="px-2 py-1.5 text-right font-mono">{li.quantity}</td>
                  <td className="px-2 py-1.5 text-right font-mono">{formatMoney(li.unitPrice)}</td>
                  <td className="px-2 py-1.5 text-right font-mono">
                    {formatMoney(li.quantity * Number(li.unitPrice))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex justify-end">
          <dl className="space-y-0.5 text-right text-sm">
            <div className="text-slate-500">
              <dt className="inline">Subtotal </dt>
              <dd className="inline font-mono text-slate-900">{formatMoney(invoice.subtotal)}</dd>
            </div>
            <div className="text-slate-500">
              <dt className="inline">Tax </dt>
              <dd className="inline font-mono text-slate-900">{formatMoney(invoice.tax)}</dd>
            </div>
            <div className="text-base font-semibold text-slate-900">
              <dt className="inline">Total </dt>
              <dd className="inline font-mono">{formatMoney(invoice.total)}</dd>
            </div>
          </dl>
        </div>
      </section>

      {invoice.notes ? (
        <section className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-700">
          <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Notes</h2>
          {invoice.notes}
        </section>
      ) : null}

      <section>
        <h2 className="mb-2 text-sm font-semibold text-slate-700">Activity</h2>
        <ActivityFeed entityId={id} fetcher="invoice" />
      </section>
    </div>
  );
}
