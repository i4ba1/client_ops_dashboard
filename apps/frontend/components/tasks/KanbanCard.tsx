'use client';

import { CSS } from '@dnd-kit/utilities';
import { useDraggable } from '@dnd-kit/core';
import { Calendar, GripVertical } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { cn } from '../../lib/utils';
import type { Task } from '../../lib/types';

const PRIORITY_TONE = {
  LOW: 'slate',
  MEDIUM: 'amber',
  HIGH: 'red',
} as const;

export function KanbanCard({ task, onClick }: { task: Task; onClick?: () => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: { type: 'task', task },
  });

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.4 : 1,
  };

  const dueDate = task.dueDate ? new Date(task.dueDate) : null;
  const isOverdue = dueDate && dueDate < new Date() && task.status !== 'DONE';
  const initials = task.assignee?.name
    ? task.assignee.name
        .split(/\s+/)
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : '?';

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group rounded-md border border-slate-200 bg-white p-3 shadow-sm transition hover:border-slate-300 hover:shadow',
        isDragging && 'ring-2 ring-slate-400',
      )}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          aria-label="Drag task"
          {...attributes}
          {...listeners}
          className="mt-0.5 cursor-grab touch-none rounded p-0.5 text-slate-300 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
        <div className="flex-1 cursor-pointer" onClick={onClick} role={onClick ? 'button' : undefined}>
          <p className="text-sm font-medium text-slate-900">{task.title}</p>
          {task.description ? (
            <p className="mt-1 line-clamp-2 text-xs text-slate-500">{task.description}</p>
          ) : null}
          <div className="mt-2 flex items-center justify-between gap-2">
            <Badge tone={PRIORITY_TONE[task.priority]} className="text-[10px]">
              {task.priority}
            </Badge>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              {dueDate ? (
                <span className={cn('inline-flex items-center gap-0.5', isOverdue && 'text-red-600')}>
                  <Calendar className="h-3 w-3" />
                  {dueDate.toLocaleDateString()}
                </span>
              ) : null}
              <span
                title={task.assignee?.name ?? 'Unassigned'}
                className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 text-[10px] font-medium text-slate-700"
              >
                {initials}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
