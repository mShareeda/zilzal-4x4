"use client";

import { useMemo, useState, useTransition } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowLeft, ArrowRight, CheckCircle2, Lock, MoreHorizontal, Pencil, Plus, Trash2, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { DueBadge, LabelChip, PriorityBadge } from "@/components/task-badges";
import { TaskDialog } from "@/components/task-dialog";
import { useTaskData } from "@/components/use-task-data";
import { ghostBtn, inputCls, primaryBtn } from "@/components/ui";
import { taskPermissions, whyCantMove, type Me } from "@/lib/task-permissions";
import { memberName, positionBetween, sortByPosition, sortColumns, todayISO } from "@/lib/tasks";
import type { BoardColumn, Task, TeamMember } from "@/lib/types";
import { createColumn, deleteColumn, moveTask, updateColumn } from "../tasks/actions";

type Props = { initialColumns: BoardColumn[]; initialTasks: Task[]; members: TeamMember[]; me: Me };
// A colour accent for each column header: green for "done" columns, otherwise cycling through a palette.
const ACCENTS = ["bg-stone-400", "bg-amber-500", "bg-violet-500", "bg-sky-500", "bg-rose-500", "bg-teal-500"];

type Items = Record<string, string[]>; // column id -> ordered task ids (only while dragging)

export function KanbanBoard({ initialColumns, initialTasks, members, me }: Props) {
  const canCreate = me.role !== "viewer";
  const isAdmin = me.role === "admin";
  const canMoveTask = (t: Task) => taskPermissions(me, t).canMove;
  const { columns, tasks, upsertTask, removeTask, upsertColumn, removeColumn } = useTaskData(initialColumns, initialTasks);
  const [dialog, setDialog] = useState<{ task: Task | null; columnId: string } | null>(null);
  const [deleting, setDeleting] = useState<BoardColumn | null>(null);
  const [addingColumn, setAddingColumn] = useState(false);
  const [newColumnName, setNewColumnName] = useState("");
  const [items, setItems] = useState<Items | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string>();
  const [, start] = useTransition();

  const sortedColumns = useMemo(() => sortColumns(columns), [columns]);
  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const today = todayISO();

  const tasksIn = (columnId: string): Task[] =>
    items
      ? (items[columnId] ?? []).map((id) => taskById.get(id)).filter((t): t is Task => !!t)
      : sortByPosition(tasks.filter((t) => t.column_id === columnId));

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const snapshot = (): Items => Object.fromEntries(sortedColumns.map((c) => [c.id, sortByPosition(tasks.filter((t) => t.column_id === c.id)).map((t) => t.id)]));
  const containerOf = (id: string, from: Items) => (id in from ? id : Object.keys(from).find((k) => from[k].includes(id)));

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
    setItems(snapshot());
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over || !items) return;
    const from = containerOf(String(active.id), items);
    const to = containerOf(String(over.id), items);
    if (!from || !to || from === to) return;

    setItems((prev) => {
      if (!prev) return prev;
      const overItems = prev[to];
      const overIndex = overItems.indexOf(String(over.id));
      const below = over && active.rect.current.translated && active.rect.current.translated.top > over.rect.top + over.rect.height;
      const index = overIndex >= 0 ? overIndex + (below ? 1 : 0) : overItems.length;
      return {
        ...prev,
        [from]: prev[from].filter((id) => id !== active.id),
        [to]: [...overItems.slice(0, index), String(active.id), ...overItems.slice(index)],
      };
    });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const id = String(active.id);
    let final = items;
    setActiveId(null);
    setItems(null);
    if (!over || !final) return;

    const container = containerOf(id, final);
    const overContainer = containerOf(String(over.id), final);
    if (!container || container !== overContainer) return;

    const oldIndex = final[container].indexOf(id);
    const overIndex = final[container].indexOf(String(over.id));
    if (overIndex >= 0 && overIndex !== oldIndex) {
      final = { ...final, [container]: arrayMove(final[container], oldIndex, overIndex) };
    }

    const list = final[container];
    const index = list.indexOf(id);
    const prev = taskById.get(list[index - 1] ?? "")?.position;
    const next = taskById.get(list[index + 1] ?? "")?.position;
    const original = taskById.get(id);
    if (!original) return;
    if (!canMoveTask(original)) return setNotice(whyCantMove(original, members));

    const position = positionBetween(prev, next);
    if (container === original.column_id && position === original.position) return;

    upsertTask({ ...original, column_id: container, position });
    start(async () => {
      const res = await moveTask(id, container, position);
      if (res.error) {
        upsertTask(original);
        setNotice(`Couldn't move that task: ${res.error}`);
      } else if (res.task) upsertTask(res.task);
    });
  }

  function cancelDrag() {
    setActiveId(null);
    setItems(null);
  }

  // ---- column actions -------------------------------------------------------
  function addColumn(e: React.FormEvent) {
    e.preventDefault();
    const name = newColumnName.trim();
    if (!name) return;
    start(async () => {
      const res = await createColumn(name);
      if (res.error) return setNotice(res.error);
      if (res.column) upsertColumn(res.column);
      setNewColumnName("");
      setAddingColumn(false);
    });
  }

  function patchColumn(col: BoardColumn, patch: { name?: string; is_done?: boolean; position?: number }) {
    upsertColumn({ ...col, ...patch });
    start(async () => {
      const res = await updateColumn(col.id, patch);
      if (res.error) {
        upsertColumn(col);
        setNotice(res.error);
      } else if (res.column) upsertColumn(res.column);
    });
  }

  function shiftColumn(col: BoardColumn, dir: -1 | 1) {
    const i = sortedColumns.findIndex((c) => c.id === col.id);
    const neighbour = sortedColumns[i + dir];
    if (!neighbour) return;
    const beyond = sortedColumns[i + dir * 2];
    const position = dir === -1 ? positionBetween(beyond?.position, neighbour.position) : positionBetween(neighbour.position, beyond?.position);
    patchColumn(col, { position });
  }

  const activeTask = activeId ? taskById.get(activeId) : undefined;

  return (
    <div className="space-y-3">
      {notice && (
        <p className="flex items-start justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200" role="status">
          {notice}
          <button onClick={() => setNotice(undefined)} aria-label="Dismiss"><X className="size-4" /></button>
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-stone-500 dark:text-stone-400">
          {tasks.length} task{tasks.length === 1 ? "" : "s"}
          {canCreate && ` · ${tasks.filter((t) => t.assignee_id === me.id).length} assigned to you`}
        </p>
        {isAdmin &&
          (addingColumn ? (
            <form onSubmit={addColumn} className="flex items-center gap-2">
              <input autoFocus value={newColumnName} onChange={(e) => setNewColumnName(e.target.value)} maxLength={60} placeholder="Column name" className={`${inputCls} !w-48`} />
              <button className={primaryBtn}>Add</button>
              <button type="button" onClick={() => setAddingColumn(false)} className={ghostBtn}>Cancel</button>
            </form>
          ) : (
            <button onClick={() => setAddingColumn(true)} className={`${ghostBtn} flex items-center gap-1.5`}>
              <Plus className="size-4" /> Add column
            </button>
          ))}
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={cancelDrag}>
        <div className="-mx-4 flex snap-x items-start gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
          {sortedColumns.map((col, i) => {
            const list = tasksIn(col.id);
            return (
              <Column
                key={col.id}
                column={col}
                tasks={list}
                accent={col.is_done ? "bg-emerald-500" : ACCENTS[sortedColumns.filter((c, j) => j < i && !c.is_done).length % ACCENTS.length]}
                canCreate={canCreate}
                isAdmin={isAdmin}
                canMoveTask={canMoveTask}
                members={members}
                isFirst={i === 0}
                isLast={i === sortedColumns.length - 1}
                memberById={memberById}
                today={today}
                onAdd={() => setDialog({ task: null, columnId: col.id })}
                onOpen={(t) => setDialog({ task: t, columnId: t.column_id })}
                onRename={() => {
                  const name = prompt("Rename column", col.name);
                  if (name !== null && name.trim() && name.trim() !== col.name) patchColumn(col, { name });
                }}
                onToggleDone={() => patchColumn(col, { is_done: !col.is_done })}
                onShift={(dir) => shiftColumn(col, dir)}
                onDelete={() => setDeleting(col)}
              />
            );
          })}

        </div>

        <DragOverlay>{activeTask && <CardBody task={activeTask} memberById={memberById} today={today} done={columns.find((c) => c.id === activeTask.column_id)?.is_done ?? false} overlay />}</DragOverlay>
      </DndContext>

      {dialog && (
        <TaskDialog
          key={dialog.task?.id ?? "new"}
          task={dialog.task}
          defaultColumnId={dialog.columnId}
          columns={sortedColumns}
          members={members}
          me={me}
          onClose={() => setDialog(null)}
          onSaved={upsertTask}
          onDeleted={removeTask}
        />
      )}

      {deleting && (
        <DeleteColumnDialog
          column={deleting}
          others={sortedColumns.filter((c) => c.id !== deleting.id)}
          taskCount={tasks.filter((t) => t.column_id === deleting.id).length}
          onClose={() => setDeleting(null)}
          onConfirm={(moveToId) =>
            start(async () => {
              const res = await deleteColumn(deleting.id, moveToId);
              if (res.error) return setNotice(res.error);
              if (moveToId) {
                const dest = tasks.filter((t) => t.column_id === moveToId);
                let pos = Math.max(0, ...dest.map((t) => t.position));
                sortByPosition(tasks.filter((t) => t.column_id === deleting.id)).forEach((t) => upsertTask({ ...t, column_id: moveToId, position: (pos += 1024) }));
              }
              removeColumn(deleting.id);
              setDeleting(null);
            })
          }
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

type ColumnProps = {
  column: BoardColumn;
  tasks: Task[];
  accent: string;
  canCreate: boolean;
  isAdmin: boolean;
  canMoveTask: (t: Task) => boolean;
  members: TeamMember[];
  isFirst: boolean;
  isLast: boolean;
  memberById: Map<string, TeamMember>;
  today: string;
  onAdd: () => void;
  onOpen: (t: Task) => void;
  onRename: () => void;
  onToggleDone: () => void;
  onShift: (dir: -1 | 1) => void;
  onDelete: () => void;
};

function Column({ column, tasks, accent, canCreate, isAdmin, canMoveTask, members, isFirst, isLast, memberById, today, onAdd, onOpen, onRename, onToggleDone, onShift, onDelete }: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  const [menu, setMenu] = useState(false);

  const item = "flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-stone-100 disabled:opacity-40 dark:hover:bg-stone-800";

  return (
    <section className="min-w-[78vw] max-w-[28rem] flex-1 basis-0 snap-start rounded-2xl bg-stone-200/60 p-2.5 sm:min-w-[13.5rem] dark:bg-stone-900/70">
      <div className={`mx-1 mb-2.5 h-1 rounded-full ${accent}`} aria-hidden />
      <header className="mb-2 flex items-center gap-2 px-1.5">
        <h2 className="truncate text-sm font-semibold" title={column.name}>{column.name}</h2>
        {column.is_done && <CheckCircle2 className="size-4 shrink-0 text-emerald-600" aria-label="Done column" />}
        <span className="rounded-full bg-stone-300/70 px-2 py-0.5 text-xs tabular-nums dark:bg-stone-800">{tasks.length}</span>
        <div className="ml-auto flex items-center">
          {canCreate && (
            <button onClick={onAdd} className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-300/70 dark:hover:bg-stone-800" aria-label={`Add task to ${column.name}`}>
              <Plus className="size-4" />
            </button>
          )}
          {isAdmin && (
            <>
              <div className="relative">
                <button onClick={() => setMenu((v) => !v)} className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-300/70 dark:hover:bg-stone-800" aria-label={`${column.name} options`}>
                  <MoreHorizontal className="size-4" />
                </button>
                {menu && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setMenu(false)} />
                    <div className="absolute right-0 top-8 z-40 w-52 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-lg dark:border-stone-700 dark:bg-stone-900" onClick={() => setMenu(false)}>
                      <button className={item} onClick={onRename}><Pencil className="size-4" /> Rename</button>
                      <button className={item} onClick={onToggleDone}><CheckCircle2 className="size-4" /> {column.is_done ? "Not a “done” column" : "Mark as “done” column"}</button>
                      <button className={item} onClick={() => onShift(-1)} disabled={isFirst}><ArrowLeft className="size-4" /> Move left</button>
                      <button className={item} onClick={() => onShift(1)} disabled={isLast}><ArrowRight className="size-4" /> Move right</button>
                      <button className={`${item} text-red-600`} onClick={onDelete}><Trash2 className="size-4" /> Delete column</button>
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </header>

      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className={`max-h-[calc(100dvh-22rem)] min-h-16 space-y-2 overflow-y-auto rounded-xl p-0.5 transition ${isOver ? "bg-amber-500/10" : ""}`}>
          {tasks.map((t) => (
            <SortableCard key={t.id} task={t} done={column.is_done} movable={canMoveTask(t)} lockedReason={canCreate && !canMoveTask(t) ? whyCantMove(t, members) : undefined} memberById={memberById} today={today} onOpen={() => onOpen(t)} />
          ))}
          {tasks.length === 0 && <p className="px-2 py-4 text-center text-xs text-stone-500 dark:text-stone-400">{canCreate ? "No tasks here yet" : "No tasks"}</p>}
        </div>
      </SortableContext>
    </section>
  );
}

function SortableCard({ task, done, movable, lockedReason, memberById, today, onOpen }: { task: Task; done: boolean; movable: boolean; lockedReason?: string; memberById: Map<string, TeamMember>; today: string; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id, disabled: { draggable: !movable, droppable: false } }); // others' cards can't be dragged, but still accept drops
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? "opacity-30" : ""}
      onClick={onOpen}
      {...attributes}
      {...listeners}
      // A locked card can't be dragged, but it can still be opened to read the details.
      aria-disabled={false}
    >
      <CardBody task={task} done={done} memberById={memberById} today={today} locked={lockedReason} />
    </div>
  );
}

function CardBody({ task, done, memberById, today, overlay, locked }: { task: Task; done: boolean; memberById: Map<string, TeamMember>; today: string; overlay?: boolean; locked?: string }) {
  const person = task.assignee_id ? memberById.get(task.assignee_id) : undefined;
  return (
    <article className={`${locked ? "cursor-default" : "cursor-grab"} space-y-2 rounded-xl border border-stone-200 bg-white p-3 text-left shadow-sm dark:border-stone-800 dark:bg-stone-950 ${overlay ? "rotate-2 shadow-xl" : "hover:border-amber-400"}`}>
      {task.labels.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {task.labels.map((l) => (
            <LabelChip key={l} label={l} />
          ))}
        </div>
      )}
      <h3 className={`text-sm font-medium leading-snug ${done ? "text-stone-500 dark:text-stone-400 line-through" : ""}`}>{task.title}</h3>
      <div className="flex items-center gap-2">
        <PriorityBadge priority={task.priority} />
        <DueBadge due={task.due_date} done={done} today={today} />
        {(person || locked) && (
          <span className="ml-auto flex items-center gap-1.5">
            {locked && (
              <span title={locked} aria-label={locked} data-locked>
                <Lock className="size-3.5 text-stone-400" />
              </span>
            )}
            {person && (
              <span title={memberName(person)}>
                <Avatar name={memberName(person)} src={person.avatar_url} size={24} />
              </span>
            )}
          </span>
        )}
      </div>
    </article>
  );
}

function DeleteColumnDialog({ column, others, taskCount, onClose, onConfirm }: { column: BoardColumn; others: BoardColumn[]; taskCount: number; onClose: () => void; onConfirm: (moveToId: string | null) => void }) {
  const [target, setTarget] = useState(others[0]?.id ?? "");
  const blocked = others.length === 0;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-5 shadow-2xl dark:bg-stone-900">
        <h2 className="text-lg font-semibold">Delete “{column.name}”?</h2>
        {blocked ? (
          <p className="text-sm text-stone-600 dark:text-stone-300">The board needs at least one column, so this one can&apos;t be deleted.</p>
        ) : taskCount > 0 ? (
          <label className="block space-y-1.5 text-sm">
            <span>
              This column has {taskCount} task{taskCount === 1 ? "" : "s"}. Move {taskCount === 1 ? "it" : "them"} to:
            </span>
            <select value={target} onChange={(e) => setTarget(e.target.value)} className={inputCls}>
              {others.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
        ) : (
          <p className="text-sm text-stone-600 dark:text-stone-300">The column is empty. This can&apos;t be undone.</p>
        )}
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className={ghostBtn}>Cancel</button>
          <button
            disabled={blocked}
            onClick={() => onConfirm(taskCount > 0 ? target : null)}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-50"
          >
            Delete column
          </button>
        </div>
      </div>
    </div>
  );
}
