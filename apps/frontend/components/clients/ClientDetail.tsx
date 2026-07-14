'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Archive, Pencil } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Spinner } from '../../components/ui/Spinner';
import { StatusBadge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { ClientForm } from './ClientForm';
import { ActivityFeed } from '../activity/ActivityFeed';
import { useClient, useArchiveClient, useAuth, useUpdateClient } from '../../lib/hooks';
import { useToast } from '../../contexts/ToastContext';
import { ApiError } from '../../lib/api-client';

export function ClientDetail({ id }: { id: string }) {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const { data: client, isLoading, isError, error } = useClient(id);
  const archive = useArchiveClient();
  const update = useUpdateClient(id);
  const [editOpen, setEditOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <Spinner /> Loading client…
      </div>
    );
  }
  if (isError) {
    return (
      <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
        {error instanceof ApiError ? error.message : 'Failed to load client'}
      </div>
    );
  }
  if (!client) return null;

  async function onArchive() {
    try {
      await archive.mutateAsync(id);
      toast.push('Client archived', 'success');
      router.push('/clients');
    } catch (e) {
      toast.push(e instanceof Error ? e.message : 'Archive failed', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/clients"
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to clients
        </Link>
      </div>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{client.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <StatusBadge status={client.status} />
            <span>{client.email}</span>
            {client.company ? <span>· {client.company}</span> : null}
            {client.phone ? <span>· {client.phone}</span> : null}
          </div>
        </div>
        {isAdmin ? (
          <div className="flex gap-2">
            <Button
              variant="secondary"
              onClick={async () => {
                if (client.status === 'ARCHIVED') {
                  await update.mutateAsync({ status: 'ACTIVE' });
                  toast.push('Client reactivated', 'success');
                } else {
                  setEditOpen(true);
                }
              }}
            >
              <Pencil className="h-3.5 w-3.5" />
              {client.status === 'ARCHIVED' ? 'Reactivate' : 'Edit'}
            </Button>
            {client.status !== 'ARCHIVED' ? (
              <Button variant="danger" onClick={() => setArchiveOpen(true)}>
                <Archive className="h-3.5 w-3.5" />
                Archive
              </Button>
            ) : null}
          </div>
        ) : null}
      </header>

      {client.notes ? (
        <section className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-700">
          <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Notes</h2>
          {client.notes}
        </section>
      ) : null}

      <section>
        <h2 className="mb-2 text-sm font-semibold text-slate-700">Activity</h2>
        <ActivityFeed entityId={id} fetcher="client" />
      </section>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit client">
        <ClientForm client={client} onSuccess={() => setEditOpen(false)} />
      </Modal>

      <Modal
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        title="Archive this client?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setArchiveOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={archive.isPending} onClick={onArchive}>
              Archive
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Archiving sets the client&apos;s status to <code className="rounded bg-slate-100 px-1">ARCHIVED</code> and removes it
          from active lists. You can reactivate it later.
        </p>
      </Modal>
    </div>
  );
}
