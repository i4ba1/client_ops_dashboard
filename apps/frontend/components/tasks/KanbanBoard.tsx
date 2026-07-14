'use client';

import { useMemo, useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { KanbanCard } from './KanbanCard';
import { KanbanColumn } from './KanbanColumn';
import { TaskForm } from './TaskForm';
import { TaskDetail } from './TaskDetail';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { Spinner } from '../ui/Spinner';
import { EmptyState } from '../ui/Table';
import { useTasks, usePatchTask, queryKeys } from '../../lib/hooks';
import { useToast } from '../../contexts/ToastContext';
import { ApiError } from '../../lib/api-client';
import type { Task, TaskStatus } from '../../lib/types';

const COLUMNS: { id: TaskStatus; title: string; tone: 'slate' | 'blue' | 'amber' | 'green' }[] = [
  { id: 'TODO', title: 'To do', tone: 'slate' },
  { id: 'IN_PROGRESS', title: 'In progress', tone: 'blue' },
  { id: 'REVIEW', title: 'Review', tone: 'amber' },
  { id: 'DONE', title: 'Done', tone: 'green' },
];

interface KanbanBoardProps {
  projectId: string;
  canCreate?: boolean;
}

interface PagedResult {
  items: Task[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function KanbanBoard({ projectId, canCreate = true }: KanbanBoardProps) {
  const toast = useToast();
  const qc = useQueryClient();
  const patchTask = usePatchTask();
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [openTask, setOpenTask] = useState<Task | null>(null);

  // We fetch all tasks for the project (no status filter) so the board
  // can group by column. Pagination isn't ideal for a Kanban view; in
  // production this would be a separate /tasks/kanban endpoint with a
  // higher limit or a paged-over-HTTP strategy. For v1: limit=100.
  const { data, isLoading, isError, error } = useTasks({
    projectId,
    limit: 100,
    page: 1,
  });

  const queryKey = queryKeys.tasks({ projectId, limit: 100, page: 1 });

  const tasksByStatus = useMemo(() => {
    const map: Record<TaskStatus, Task[]> = {
      TODO: [],
      IN_PROGRESS: [],
      REVIEW: [],
      DONE: [],
    };
    for (const t of data?.items ?? []) {
      (map[t.status] ?? map.TODO).push(t);
    }
    return map;
  }, [data]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor),
  );

  function onDragStart(e: DragStartEvent) {
    const id = String(e.active.id);
    const task = (data?.items ?? []).find((t) => t.id === id);
    if (task) setActiveTask(task);
  }

  async function onDragEnd(e: DragEndEvent) {
    setActiveTask(null);
    if (!e.over) return;
    const taskId = String(e.active.id);
    const target = String(e.over.id);
    if (!COLUMNS.find((c) => c.id === target)) return;

    const task = (data?.items ?? []).find((t) => t.id === taskId);
    if (!task || task.status === target) return;

    // Optimistic update: snapshot the cached page, mutate, rollback on error.
    const previous = qc.getQueryData<PagedResult>(queryKey);
    qc.setQueryData<PagedResult>(queryKey, (old) => {
      if (!old) return old;
      return {
        ...old,
        items: old.items.map((t) => (t.id === taskId ? { ...t, status: target as TaskStatus } : t)),
      };
    });

    try {
      await patchTask.mutateAsync({ id: taskId, input: { status: target as TaskStatus } });
    } catch (err) {
      if (previous) qc.setQueryData(queryKey, previous);
      const msg = err instanceof ApiError ? err.message : 'Status change failed';
      toast.push(msg, 'error');
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <Spinner /> Loading board…
      </div>
    );
  }
  if (isError) {
    return (
      <EmptyState
        title="Failed to load tasks"
        hint={error instanceof Error ? error.message : 'Unknown error'}
      />
    );
  }
  const totalTasks = (data?.items ?? []).length;

  return (
    <>
      <div className="mb-2 flex justify-end">
        {canCreate ? (
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> New task
          </Button>
        ) : null}
      </div>

      {totalTasks === 0 ? (
        <EmptyState
          title="No tasks on this board"
          hint="Create the first task to populate the columns."
          action={canCreate ? <Button onClick={() => setCreateOpen(true)}>Create a task</Button> : undefined}
        />
      ) : (
        <DndContext
          sensors={sensors}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDragCancel={() => setActiveTask(null)}
        >
          <div className="flex gap-3 overflow-x-auto pb-2">
            {COLUMNS.map((col) => (
              <KanbanColumn
                key={col.id}
                id={col.id}
                title={col.title}
                count={tasksByStatus[col.id].length}
                tone={col.tone}
              >
                {tasksByStatus[col.id].map((task) => (
                  <KanbanCard key={task.id} task={task} onClick={() => setOpenTask(task)} />
                ))}
              </KanbanColumn>
            ))}
          </div>
          <DragOverlay>
            {activeTask ? <KanbanCard task={activeTask} /> : null}
          </DragOverlay>
        </DndContext>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New task">
        <TaskForm defaultProjectId={projectId} onSuccess={() => setCreateOpen(false)} />
      </Modal>

      <Modal
        open={!!openTask}
        onClose={() => setOpenTask(null)}
        title={openTask?.title ?? 'Task'}
        className="max-w-lg"
      >
        {openTask ? (
          <TaskDetail
            task={openTask}
            onChanged={() => {
              setOpenTask(null);
            }}
            onDeleted={() => {
              setOpenTask(null);
            }}
          />
        ) : null}
      </Modal>
    </>
  );
}
