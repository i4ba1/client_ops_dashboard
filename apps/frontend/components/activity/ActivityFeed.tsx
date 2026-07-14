'use client';

import { Activity } from 'lucide-react';
import { useClientActivity, useProjectActivity, useTaskActivity, useInvoiceActivity } from '../../lib/hooks';
import { Spinner } from '../ui/Spinner';
import type { ActivityLogEntry } from '../../lib/types';

const ACTION_TONE: Record<string, string> = {
  CREATE: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  UPDATE: 'bg-blue-50 text-blue-700 ring-blue-200',
  DELETE: 'bg-red-50 text-red-700 ring-red-200',
};

interface ActivityPage {
  items: ActivityLogEntry[];
}

export function ActivityFeed({ entityId, fetcher }: { entityId: string; fetcher: 'client' | 'project' | 'task' | 'invoice' }) {
  // All four hooks are called unconditionally to satisfy React's rules
  // of hooks; the right one is enabled and the others are skipped via `enabled`.
  const clientHook = useClientActivity(fetcher === 'client' ? entityId : undefined);
  const projectHook = useProjectActivity(fetcher === 'project' ? entityId : undefined);
  const taskHook = useTaskActivity(fetcher === 'task' ? entityId : undefined);
  const invoiceHook = useInvoiceActivity(fetcher === 'invoice' ? entityId : undefined);

  const active =
    fetcher === 'client' ? clientHook :
    fetcher === 'project' ? projectHook :
    fetcher === 'task' ? taskHook :
    invoiceHook;
  const { data, isLoading } = active;

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <Spinner /> Loading activity…
      </div>
    );
  }

  const items: ActivityLogEntry[] = (data?.items ?? []) as ActivityLogEntry[];

  if (items.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-sm text-slate-500">
        <Activity className="h-4 w-4" />
        No activity recorded yet.
      </div>
    );
  }

  return (
    <ol className="space-y-2">
      {items.map((e) => (
        <li
          key={e.id}
          className="flex items-start gap-3 rounded-md border border-slate-100 bg-white px-3 py-2 text-sm"
        >
          <span
            className={`mt-0.5 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
              ACTION_TONE[e.action] ?? 'bg-slate-50 text-slate-700 ring-slate-200'
            }`}
          >
            {e.action}
          </span>
          <div className="flex-1">
            <div className="text-slate-700">
              <span className="font-medium">{e.entityType.toLowerCase()}</span> by{' '}
              <span className="text-slate-900">{e.actorName}</span>
            </div>
            <div className="text-xs text-slate-400">
              {new Date(e.timestamp).toLocaleString()}
              {e.after ? (
                <span className="ml-2 font-mono text-slate-500">
                  {Object.entries(e.after)
                    .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
                    .join(' ')}
                </span>
              ) : null}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
