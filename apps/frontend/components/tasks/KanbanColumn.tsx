'use client';

import { ReactNode } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { cn } from '../../lib/utils';

export interface KanbanColumnProps {
  id: string;
  title: string;
  count: number;
  tone?: 'slate' | 'blue' | 'amber' | 'green';
  children: ReactNode;
}

const TONE_CLASSES: Record<NonNullable<KanbanColumnProps['tone']>, string> = {
  slate: 'bg-slate-100 text-slate-700',
  blue: 'bg-blue-50 text-blue-700',
  amber: 'bg-amber-50 text-amber-700',
  green: 'bg-emerald-50 text-emerald-700',
};

export function KanbanColumn({ id, title, count, tone = 'slate', children }: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id, data: { type: 'column' } });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex w-72 shrink-0 flex-col rounded-lg border border-slate-200 bg-slate-50/50 p-2 transition',
        isOver && 'border-slate-400 bg-slate-100',
      )}
    >
      <div className="mb-2 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
              TONE_CLASSES[tone],
            )}
          >
            {title}
          </span>
          <span className="text-xs text-slate-400">{count}</span>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 overflow-y-auto">{children}</div>
    </div>
  );
}
