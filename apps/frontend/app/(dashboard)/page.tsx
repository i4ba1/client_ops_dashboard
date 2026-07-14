'use client';

import { useEffect, useState } from 'react';
import { api, ApiError } from '../../lib/api-client';
import { useAuth } from '../../contexts/AuthContext';

interface HealthResponse {
  status: 'ok' | 'degraded';
  postgres: 'up' | 'down';
  mongo: 'up' | 'down';
  timestamp: string;
}

export default function DashboardHome() {
  const { user } = useAuth();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get<{ data: HealthResponse }>('/health');
        setHealth(res.data);
      } catch (e) {
        setHealthError(e instanceof ApiError ? e.message : 'Failed to load health');
      }
    })();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">
          Welcome back, {user?.name ?? 'there'}.
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          This is the M1 foundation. Clients, projects, tasks, invoices, Kanban board and analytics widgets land in M2–M6.
        </p>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="mb-2 text-sm font-semibold text-slate-700">System health</h2>
        {healthError ? (
          <p className="text-sm text-red-600">{healthError}</p>
        ) : health ? (
          <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            <Stat label="Overall" value={health.status} />
            <Stat label="Postgres" value={health.postgres} />
            <Stat label="MongoDB" value={health.mongo} />
            <Stat label="Checked" value={new Date(health.timestamp).toLocaleTimeString()} />
          </dl>
        ) : (
          <p className="text-sm text-slate-500">Checking…</p>
        )}
      </section>

      <section className="rounded-lg border border-dashed border-slate-300 bg-white p-5">
        <h2 className="mb-2 text-sm font-semibold text-slate-700">Coming in M2–M6</h2>
        <ul className="list-disc pl-5 text-sm text-slate-600 space-y-1">
          <li>Client management (CRUD, search, filter, paginate)</li>
          <li>Project management with assignee assignment</li>
          <li>Task management with a Kanban board (drag-and-drop)</li>
          <li>Invoice management with auto-overdue checks</li>
          <li>Discord webhook notifications on key events</li>
          <li>Dashboard analytics (charts, top clients, recent activity)</li>
          <li>File attachments to projects and tasks</li>
        </ul>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-0.5 font-mono text-sm text-slate-800">{value}</dd>
    </div>
  );
}
