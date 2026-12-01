"use client";

import { useMemo, useState, useTransition } from "react";
import { Check, Plus, Search } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { DueBadge, LabelChip, PriorityBadge } from "@/components/task-badges";
import { TaskDialog } from "@/components/task-dialog";
import { taskPermissions, whyCantMove, type Me } from "@/lib/task-permissions";
import { useTaskData } from "@/components/use-task-data";
import { inputCls, primaryBtn } from "@/components/ui";
import { PRIORITIES, PRIORITY_LABELS, PRIORITY_RANK, addDaysISO, memberName, sortColumns, todayISO } from "@/lib/tasks";
import type { BoardColumn, Task, TeamMember } from "@/lib/types";
import { moveTask } from "./actions";

type Props = { initialColumns: BoardColumn[]; initialTasks: Task[]; members: TeamMember[]; me: Me };

export function TasksView({ initialColumns, initialTasks, members, me }: Props) {
  const meId = me.id;
  const canCreate = me.role !== "viewer";
  const { columns, tasks, upsertTask, removeTask } = useTaskData(initialColumns, initialTasks);
  const [dialog, setDialog] = useState<{ task: Task | null } | null>(null);
  const [, start] = useTransition();
  const [notice, setNotice] = useState<string>();

  const [q, setQ] = useState("");
  const [status, setStatus] = useState("open");
  const [assignee, setAssignee] = useState("all");
  const [priority, setPriority] = useState("all");
  const [due, setDue] = useState("all");
  const [sort, setSort] = useState("due");

  const sortedColumns = useMemo(() => sortColumns(columns), [columns]);
  const colById = useMemo(() => new Map(columns.map((c) => [c.id, c])), [columns]);
  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const today = todayISO();
  const isDone = (t: Task) => colById.get(t.column_id)?.is_done ?? false;

  const stats = useMemo(() => {
    const open = tasks.filter((t) => !(colById.get(t.column_id)?.is_done ?? false));
    return {
      open: open.length,
      overdue: open.filter((t) => t.due_date && t.due_date < today).length,
      week: open.filter((t) => t.due_date && t.due_date >= today && t.due_date <= addDaysISO(today, 7)).length,
      done: tasks.length - open.length,
    };
  }, [tasks, colById, today]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = tasks.filter((t) => {
      const done = colById.get(t.column_id)?.is_done ?? false;
      if (status === "open" ? done : status !== "all" && t.column_id !== status) return false;
      if (assignee === "me" ? t.assignee_id !== meId : assignee === "none" ? t.assignee_id !== null : assignee !== "all" && t.assignee_id !== assignee) return false;
      if (priority !== "all" && t.priority !== priority) return false;
      if (due === "overdue" && !(t.due_date && t.due_date < today && !done)) return false;
      if (due === "week" && !(t.due_date && t.due_date >= today && t.due_date <= addDaysISO(today, 7))) return false;
      if (due === "none" && t.due_date) return false;
      if (needle && !`${t.title} ${t.description ?? ""} ${t.labels.join(" ")}`.toLowerCase().includes(needle)) return false;
      return true;
    });
    const byDue = (a: Task, b: Task) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999");
    return list.sort((a, b) => {
      if (sort === "priority") return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || byDue(a, b);
      if (sort === "created") return b.created_at.localeCompare(a.created_at);
      if (sort === "title") return a.title.localeCompare(b.title);
      return byDue(a, b) || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    });
  }, [tasks, colById, q, status, assignee, priority, due, sort, meId, today]);

  function toggleDone(task: Task) {
    if (!taskPermissions(me, task).canMove) return setNotice(whyCantMove(task, members));
    const target = isDone(task) ? sortedColumns.find((c) => !c.is_done) : sortedColumns.find((c) => c.is_done);
    if (!target) return setNotice("Mark one of your board columns as a “done” column first (Kanban → column menu).");
    const last = Math.max(0, ...tasks.filter((t) => t.column_id === target.id).map((t) => t.position));
    const moved = { ...task, column_id: target.id, position: last + 1024 };
    const original = task;
    upsertTask(moved);
    start(async () => {
      const res = await moveTask(task.id, target.id, moved.position);
      if (res.error) {
        upsertTask(original);
        setNotice(res.error);
      } else if (res.task) upsertTask(res.task);
    });
  }

  const filtersActive = q || status !== "open" || assignee !== "all" || priority !== "all" || due !== "all";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Open", stats.open, ""],
          ["Overdue", stats.overdue, stats.overdue ? "text-red-600" : ""],
          ["Due in 7 days", stats.week, ""],
          ["Done", stats.done, "text-emerald-600"],
        ].map(([label, value, cls]) => (
          <div key={label as string} className="rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
            <div className={`text-2xl font-semibold tabular-nums ${cls}`}>{value}</div>
            <div className="text-xs text-stone-500">{label}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-500 dark:text-stone-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tasks…" className={`${inputCls} pl-9`} />
        </div>
        {canCreate && (
          <button onClick={() => setDialog({ task: null })} className={`${primaryBtn} flex items-center gap-1.5`}>
            <Plus className="size-4" /> New task
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls} aria-label="Status">
          <option value="open">Open tasks</option>
          <option value="all">All statuses</option>
          {sortedColumns.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className={inputCls} aria-label="Assignee">
          <option value="all">Anyone</option>
          <option value="me">Assigned to me</option>
          <option value="none">Unassigned</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>{memberName(m)}</option>
          ))}
        </select>
        <select value={priority} onChange={(e) => setPriority(e.target.value)} className={inputCls} aria-label="Priority">
          <option value="all">Any priority</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
          ))}
        </select>
        <select value={due} onChange={(e) => setDue(e.target.value)} className={inputCls} aria-label="Due date">
          <option value="all">Any due date</option>
          <option value="overdue">Overdue</option>
          <option value="week">Due in 7 days</option>
          <option value="none">No due date</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} className={inputCls} aria-label="Sort by">
          <option value="due">Sort: due date</option>
          <option value="priority">Sort: priority</option>
          <option value="created">Sort: newest</option>
          <option value="title">Sort: title</option>
        </select>
      </div>

      {notice && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200" role="status">
          {notice}
        </p>
      )}

      <ul className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white dark:divide-stone-800 dark:border-stone-800 dark:bg-stone-900">
        {visible.length === 0 && (
          <li className="p-8 text-center text-sm text-stone-500">
            {tasks.length === 0
              ? canCreate ? "No tasks yet. Click “New task” to add the first one." : "No tasks yet."
              : filtersActive ? "No tasks match these filters." : "Nothing here."}
          </li>
        )}
        {visible.map((t) => {
          const done = isDone(t);
          const person = t.assignee_id ? memberById.get(t.assignee_id) : undefined;
          const movable = taskPermissions(me, t).canMove;
          return (
            <li key={t.id} className="flex items-start gap-3 p-3 sm:items-center sm:p-4">
              <button
                onClick={() => toggleDone(t)}
                disabled={!movable}
                title={movable ? undefined : whyCantMove(t, members)}
                aria-label={done ? "Reopen task" : "Mark as done"}
                className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border transition sm:mt-0 ${
                  done ? "border-emerald-500 bg-emerald-500 text-white" : "border-stone-300 hover:border-amber-500 dark:border-stone-600"
                } disabled:cursor-not-allowed`}
              >
                {done && <Check className="size-3.5" />}
              </button>
              <button onClick={() => setDialog({ task: t })} className="min-w-0 flex-1 space-y-1.5 text-left">
                <div className={`truncate font-medium ${done ? "text-stone-500 dark:text-stone-400 line-through" : ""}`}>{t.title}</div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="rounded bg-stone-100 px-1.5 py-0.5 text-xs text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                    {colById.get(t.column_id)?.name ?? "—"}
                  </span>
                  <PriorityBadge priority={t.priority} />
                  <DueBadge due={t.due_date} done={done} today={today} />
                  {t.labels.map((l) => (
                    <LabelChip key={l} label={l} />
                  ))}
                </div>
              </button>
              {person && (
                <span title={memberName(person)}>
                  <Avatar name={memberName(person)} src={person.avatar_url} size={28} />
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-stone-500 dark:text-stone-400">
        Showing {visible.length} of {tasks.length} task{tasks.length === 1 ? "" : "s"}
      </p>

      {dialog && (
        <TaskDialog
          key={dialog.task?.id ?? "new"}
          task={dialog.task}
          defaultColumnId={sortedColumns.find((c) => !c.is_done)?.id ?? sortedColumns[0]?.id ?? ""}
          columns={sortedColumns}
          members={members}
          me={me}
          onClose={() => setDialog(null)}
          onSaved={upsertTask}
          onDeleted={removeTask}
        />
      )}
    </div>
  );
}
