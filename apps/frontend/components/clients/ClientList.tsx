'use client';

import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Table, THead, TBody, TR, TH, TD, EmptyState } from '../../components/ui/Table';
import { StatusBadge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { Modal } from '../../components/ui/Modal';
import { ClientForm } from './ClientForm';
import { useClients, useAuth } from '../../lib/hooks';
import type { ClientListParams } from '../../lib/hooks';

const STATUS_OPTIONS = [
  { value: '', label: 'Any status' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PAUSED', label: 'Paused' },
  { value: 'ARCHIVED', label: 'Archived' },
];

const SORT_OPTIONS = [
  { value: 'createdAt', label: 'Newest first' },
  { value: 'name', label: 'Name (A→Z)' },
  { value: 'updatedAt', label: 'Recently updated' },
];

export function ClientList() {
  const router = useRouter();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [params, setParams] = useState<ClientListParams>({ page: 1, limit: 20, sortBy: 'createdAt', sortDir: 'desc' });
  const [searchInput, setSearchInput] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const { data, isLoading, isError, error } = useClients(params);

  function updateParam(patch: Partial<ClientListParams>) {
    setParams((prev) => ({ ...prev, page: 1, ...patch }));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Clients</h1>
          <p className="text-sm text-slate-500">Manage customer accounts and engagements.</p>
        </div>
        {isAdmin ? (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            New client
          </Button>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search by name, company, or email…"
            className="pl-8"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') updateParam({ search: searchInput || undefined });
            }}
          />
        </div>
        <Select
          options={STATUS_OPTIONS}
          value={params.status ?? ''}
          onChange={(e) => updateParam({ status: (e.target.value || undefined) as ClientListParams['status'] })}
        />
        <Select
          options={SORT_OPTIONS}
          value={`${params.sortBy ?? 'createdAt'}:${params.sortDir ?? 'desc'}`}
          onChange={(e) => {
            const [sortBy, sortDir] = e.target.value.split(':') as [
              ClientListParams['sortBy'],
              ClientListParams['sortDir'],
            ];
            updateParam({ sortBy, sortDir });
          }}
        />
        <Button variant="secondary" onClick={() => updateParam({ search: searchInput || undefined })}>
          Apply
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Spinner /> Loading clients…
        </div>
      ) : isError ? (
        <EmptyState title="Failed to load clients" hint={error instanceof Error ? error.message : 'Unknown error'} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No clients yet"
          hint="Create your first client to get started."
          action={
            isAdmin ? <Button onClick={() => setCreateOpen(true)}>Create a client</Button> : undefined
          }
        />
      ) : (
        <>
          <Table>
            <THead>
              <TR>
                <TH>Name</TH>
                <TH>Company</TH>
                <TH>Email</TH>
                <TH>Status</TH>
                <TH>Created</TH>
              </TR>
            </THead>
            <TBody>
              {data.items.map((c) => (
                <TR key={c.id} onClick={() => router.push(`/clients/${c.id}`)}>
                  <TD className="font-medium text-slate-900">{c.name}</TD>
                  <TD>{c.company ?? '—'}</TD>
                  <TD>{c.email}</TD>
                  <TD><StatusBadge status={c.status} /></TD>
                  <TD>{new Date(c.createdAt).toLocaleDateString()}</TD>
                </TR>
              ))}
            </TBody>
          </Table>

          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            onPage={(p) => setParams((prev) => ({ ...prev, page: p }))}
          />
        </>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New client">
        <ClientForm onSuccess={() => setCreateOpen(false)} />
      </Modal>
    </div>
  );
}

function Pagination({
  page,
  totalPages,
  total,
  onPage,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPage: (p: number) => void;
}) {
  if (totalPages <= 1) return <div className="text-xs text-slate-500">{total} total</div>;
  return (
    <div className="flex items-center justify-between text-xs text-slate-500">
      <span>{total} total · page {page} of {totalPages}</span>
      <div className="flex gap-1">
        <Button variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Prev
        </Button>
        <Button variant="secondary" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
}
