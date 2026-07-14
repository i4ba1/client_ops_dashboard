'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Plus, Search } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Table, THead, TBody, TR, TH, TD, EmptyState } from '../../components/ui/Table';
import { StatusBadge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { Modal } from '../../components/ui/Modal';
import { ProjectForm } from './ProjectForm';
import { useProjects, useAuth } from '../../lib/hooks';
import type { ProjectListParams } from '../../lib/hooks';

const STATUS_OPTIONS = [
  { value: '', label: 'Any status' },
  { value: 'PLANNING', label: 'Planning' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'ON_HOLD', label: 'On hold' },
  { value: 'COMPLETED', label: 'Completed' },
];

export function ProjectList() {
  const router = useRouter();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [params, setParams] = useState<ProjectListParams>({ page: 1, limit: 20 });
  const [searchInput, setSearchInput] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const { data, isLoading, isError, error } = useProjects(params);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Projects</h1>
          <p className="text-sm text-slate-500">Engagements scoped to a client.</p>
        </div>
        {isAdmin ? (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            New project
          </Button>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search by name or description…"
            className="pl-8"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setParams((prev) => ({ ...prev, page: 1, search: searchInput || undefined }));
            }}
          />
        </div>
        <Select
          options={STATUS_OPTIONS}
          value={params.status ?? ''}
          onChange={(e) =>
            setParams((prev) => ({
              ...prev,
              page: 1,
              status: (e.target.value || undefined) as ProjectListParams['status'],
            }))
          }
        />
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Spinner /> Loading projects…
        </div>
      ) : isError ? (
        <EmptyState title="Failed to load projects" hint={error instanceof Error ? error.message : 'Unknown error'} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No projects yet"
          hint="Group client work into projects to track tasks and assign staff."
          action={isAdmin ? <Button onClick={() => setCreateOpen(true)}>Create a project</Button> : undefined}
        />
      ) : (
        <>
          <Table>
            <THead>
              <TR>
                <TH>Name</TH>
                <TH>Client</TH>
                <TH>Status</TH>
                <TH>Tasks</TH>
                <TH>Assignees</TH>
                <TH>Due</TH>
              </TR>
            </THead>
            <TBody>
              {data.items.map((p) => (
                <TR key={p.id} onClick={() => router.push(`/projects/${p.id}`)}>
                  <TD className="font-medium text-slate-900">{p.name}</TD>
                  <TD>{p.client?.name ?? '—'}</TD>
                  <TD><StatusBadge status={p.status} /></TD>
                  <TD>{p._count?.tasks ?? 0}</TD>
                  <TD>{p._count?.assignees ?? 0}</TD>
                  <TD>{p.dueDate ? new Date(p.dueDate).toLocaleDateString() : '—'}</TD>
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

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New project">
        <ProjectForm onSuccess={() => setCreateOpen(false)} />
      </Modal>
    </div>
  );
}
