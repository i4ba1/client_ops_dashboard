import { ReactNode } from 'react';
import { cn } from '../../lib/utils';

type Tone = 'slate' | 'green' | 'amber' | 'red' | 'blue' | 'violet' | 'sky';

interface BadgeProps {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}

const TONES: Record<Tone, string> = {
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  blue: 'bg-blue-50 text-blue-700 ring-blue-200',
  violet: 'bg-violet-50 text-violet-700 ring-violet-200',
  sky: 'bg-sky-50 text-sky-700 ring-sky-200',
};

export function Badge({ tone = 'slate', children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const STATUS_TONE: Record<string, Tone> = {
  ACTIVE: 'green',
  PAUSED: 'amber',
  ARCHIVED: 'slate',
  PLANNING: 'blue',
  ON_HOLD: 'amber',
  COMPLETED: 'violet',
  TODO: 'slate',
  IN_PROGRESS: 'blue',
  REVIEW: 'amber',
  DONE: 'green',
  DRAFT: 'slate',
  SENT: 'blue',
  PAID: 'green',
  OVERDUE: 'red',
  LOW: 'slate',
  MEDIUM: 'amber',
  HIGH: 'red',
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={STATUS_TONE[status] ?? 'slate'}>{status.replace('_', ' ')}</Badge>;
}
