"use client";

import { useEffect, useState, useTransition } from "react";
import { Trash2, X } from "lucide-react";
import { createTask, deleteTask, updateTask } from "@/app/(dashboard)/tasks/actions";
import { PRIORITIES, PRIORITY_LABELS, memberName } from "@/lib/tasks";
import { taskPermissions, whyCantEdit, whyCantMove, type Me } from "@/lib/task-permissions";
import type { BoardColumn, Priority, Task, TeamMember } from "@/lib/types";
import { ghostBtn, inputCls, primaryBtn } from "./ui";

type Props = {
  task: Task | null; // null = creating
  defaultColumnId: string;
  columns: BoardColumn[];
  members: TeamMember[];
  me: Me;
  onClose: () => void;
  onSaved: (task: Task) => void;
  onDeleted: (id: string) => void;
};

export function TaskDialog({ task, defaultColumnId, columns, members, me, onClose, onSaved, onDeleted }: Props) {
  // New tasks: any editor. Existing tasks: moving needs the assignee (or an admin); editing details needs the creator (or an admin).
  const perms = task ? taskPermissions(me, task) : { canMove: me.role !== "viewer", canEdit: me.role !== "viewer" };
  const canSave = perms.canMove || perms.canEdit;
  const lockStatus = !perms.canMove;
  const lockDetails = !perms.canEdit;
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [form, setForm] = useState({
    title: task?.title ?? "",
    description: task?.description ?? "",
    column_id: task?.column_id ?? defaultColumnId,
    priority: (task?.priority ?? "medium") as Priority,
    due_date: task?.due_date ?? "",
    assignee_id: task?.assignee_id ?? "",
    labels: (task?.labels ?? []).join(", "),
  });
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    start(async () => {
      const res = task ? await updateTask(task.id, form) : await createTask(form);
      if (res.error) return setError(res.error);
      if (res.task) onSaved(res.task);
      onClose();
    });
  }

  function remove() {
    if (!task || !confirm(`Delete “${task.title}”? This can't be undone.`)) return;
    start(async () => {
      const res = await deleteTask(task.id);
      if (res.error) return setError(res.error);
      onDeleted(task.id);
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/50 sm:place-items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        onSubmit={submit}
        className="max-h-[92dvh] w-full max-w-lg space-y-4 overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl dark:bg-stone-900"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{task ? (canSave ? "Edit task" : "Task details") : "New task"}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>

        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Title</span>
          <input autoFocus required maxLength={200} value={form.title} onChange={(e) => set("title", e.target.value)} disabled={lockDetails} className={inputCls} placeholder="What needs to be done?" />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Description</span>
          <textarea rows={4} value={form.description} onChange={(e) => set("description", e.target.value)} disabled={lockDetails} className={inputCls} placeholder="Details, links, notes…" />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Status</span>
            <select value={form.column_id} onChange={(e) => set("column_id", e.target.value)} disabled={lockStatus} className={inputCls}>
              {columns.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Priority</span>
            <select value={form.priority} onChange={(e) => set("priority", e.target.value as Priority)} disabled={lockDetails} className={inputCls}>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Due date</span>
            <input type="date" value={form.due_date} onChange={(e) => set("due_date", e.target.value)} disabled={lockDetails} className={inputCls} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Assigned to</span>
            <select value={form.assignee_id} onChange={(e) => set("assignee_id", e.target.value)} disabled={lockDetails} className={inputCls}>
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>{memberName(m)}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Labels</span>
          <input value={form.labels} onChange={(e) => set("labels", e.target.value)} disabled={lockDetails} className={inputCls} placeholder="sponsors, permits, media (comma separated)" />
        </label>

        {task && !perms.canMove && perms.canEdit && (
          <p className="rounded-lg bg-stone-100 px-3 py-2 text-sm text-stone-600 dark:bg-stone-800 dark:text-stone-300">{whyCantMove(task, members)}</p>
        )}
        {task && perms.canMove && !perms.canEdit && (
          <p className="rounded-lg bg-stone-100 px-3 py-2 text-sm text-stone-600 dark:bg-stone-800 dark:text-stone-300">You can update this task&apos;s status. {whyCantEdit(task, members)}</p>
        )}
        {task && !canSave && me.role !== "viewer" && (
          <p className="rounded-lg bg-stone-100 px-3 py-2 text-sm text-stone-600 dark:bg-stone-800 dark:text-stone-300">{whyCantMove(task, members)} {whyCantEdit(task, members)}</p>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}

        {canSave ? (
          <div className="flex items-center gap-2 pt-1">
            {task && perms.canEdit && (
              <button type="button" onClick={remove} disabled={pending} className="mr-auto flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950">
                <Trash2 className="size-4" /> Delete
              </button>
            )}
            <button type="button" onClick={onClose} className={`${ghostBtn} ${task && perms.canEdit ? "" : "ml-auto"}`}>Cancel</button>
            <button disabled={pending} className={primaryBtn}>{pending ? "Saving…" : task ? "Save" : "Add task"}</button>
          </div>
        ) : (
          me.role === "viewer" && <p className="text-sm text-stone-500">You have read-only access, so you can&apos;t change tasks.</p>
        )}
      </form>
    </div>
  );
}
