'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Search } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Table, THead, TBody, TR, TH, TD, EmptyState } from '../../components/ui/Table';
import { StatusBadge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { Modal } from '../../components/ui/Modal';
import { InvoiceForm } from './InvoiceForm';
import { useInvoices, useRunJobs, useAuth } from '../../lib/hooks';
import { useToast } from '../../contexts/ToastContext';
import type { InvoiceListParams } from '../../lib/hooks';
import { formatMoney } from './_format';

const STATUS_OPTIONS = [
  { value: '', label: 'Any status' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'SENT', label: 'Sent' },
  { value: 'PAID', label: 'Paid' },
  { value: 'OVERDUE', label: 'Overdue' },
];

export function InvoiceList() {
  const router = useRouter();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const toast = useToast();
  const [params, setParams] = useState<InvoiceListParams>({ page: 1, limit: 20 });
  const [searchInput, setSearchInput] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const { data, isLoading, isError, error } = useInvoices(params);
  const runJobs = useRunJobs();

  async function runOverdueJobs() {
    try {
      const r = await runJobs.mutateAsync();
      toast.push(
        `overdue tasks=${r.overdueTasks} · overdue invoices=${r.overdueInvoices} · tokens cleaned=${r.refreshedTokensDeleted}`,
        'success',
      );
      // Invalidate every list that may have changed.
      // Cheap: router refresh isn't needed; TanStack will refetch.
    } catch (e) {
      toast.push(e instanceof Error ? e.message : 'Job run failed', 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Invoices</h1>
          <p className="text-sm text-slate-500">Billing per client. Auto-overdue flagging runs daily at 08:00.</p>
        </div>
        <div className="flex gap-2">
          {!isAdmin ? null : (
            <Button
              variant="secondary"
              loading={runJobs.isPending}
              onClick={runOverdueJobs}
              title="DEV ONLY: manually trigger the overdue-job suite"
            >
              Run overdue jobs (dev)
            </Button>
          )}
          {isAdmin ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              New invoice
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search by invoice number…"
            className="pl-8"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setParams((p) => ({ ...p, page: 1, search: searchInput || undefined }));
            }}
          />
        </div>
        <Select
          options={STATUS_OPTIONS}
          value={params.status ?? ''}
          onChange={(e) =>
            setParams((p) => ({
              ...p,
              page: 1,
              status: (e.target.value || undefined) as InvoiceListParams['status'],
            }))
          }
        />
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Spinner /> Loading invoices…
        </div>
      ) : isError ? (
        <EmptyState title="Failed to load invoices" hint={error instanceof Error ? error.message : 'Unknown error'} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No invoices yet"
          hint="Create your first invoice to bill a client."
          action={isAdmin ? <Button onClick={() => setCreateOpen(true)}>Create an invoice</Button> : undefined}
        />
      ) : (
        <>
          <Table>
            <THead>
              <TR>
                <TH>Number</TH>
                <TH>Client</TH>
                <TH>Status</TH>
                <TH>Due</TH>
                <TH>Total</TH>
              </TR>
            </THead>
            <TBody>
              {data.items.map((inv) => (
                <TR key={inv.id} onClick={() => router.push(`/invoices/${inv.id}`)}>
                  <TD className="font-mono text-xs text-slate-900">{inv.invoiceNumber}</TD>
                  <TD>{inv.client?.name ?? '—'}</TD>
                  <TD><StatusBadge status={inv.status} /></TD>
                  <TD>{new Date(inv.dueDate).toLocaleDateString()}</TD>
                  <TD className="text-right font-mono text-sm">{formatMoney(inv.total)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{data.total} total · page {data.page} of {data.totalPages}</span>
            <div className="flex gap-1">
              <Button variant="secondary" disabled={data.page <= 1} onClick={() => setParams((p) => ({ ...p, page: p.page! - 1 }))}>
                Prev
              </Button>
              <Button variant="secondary" disabled={data.page >= data.totalPages} onClick={() => setParams((p) => ({ ...p, page: p.page! + 1 }))}>
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New invoice" className="max-w-2xl">
        <InvoiceForm onSuccess={() => setCreateOpen(false)} />
      </Modal>
    </div>
  );
}
