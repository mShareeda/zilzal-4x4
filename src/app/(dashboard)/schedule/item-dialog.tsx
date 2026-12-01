"use client";

import { useEffect, useState, useTransition } from "react";
import { Trash2, X } from "lucide-react";
import { ghostBtn, inputCls, primaryBtn } from "@/components/ui";
import { hhmm } from "@/lib/schedule";
import { memberName } from "@/lib/tasks";
import type { ScheduleItem, ScheduleKind, TeamMember } from "@/lib/types";
import { createItem, deleteItem, updateItem } from "./actions";

type Props = {
  kind: ScheduleKind;
  item: ScheduleItem | null; // null = creating
  defaults: { date: string; start_time?: string };
  members: TeamMember[];
  canEdit: boolean;
  onClose: () => void;
  onSaved: (item: ScheduleItem) => void;
  onDeleted: (id: string) => void;
};

export function ItemDialog({ kind, item, defaults, members, canEdit, onClose, onSaved, onDeleted }: Props) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [form, setForm] = useState({
    title: item?.title ?? "",
    description: item?.description ?? "",
    start_date: item?.start_date ?? defaults.date,
    end_date: item?.end_date ?? "",
    start_time: hhmm(item?.start_time) || defaults.start_time || "09:00",
    end_time: hhmm(item?.end_time),
    location: item?.location ?? "",
    owner_id: item?.owner_id ?? "",
    is_done: item?.is_done ?? false,
  });
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));
  const isMilestone = kind === "milestone";
  const noun = isMilestone ? "milestone" : "slot";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    start(async () => {
      const input = { ...form, kind };
      const res = item ? await updateItem(item.id, input) : await createItem(input);
      if (res.error) return setError(res.error);
      if (res.item) onSaved(res.item);
      onClose();
    });
  }

  function remove() {
    if (!item || !confirm(`Delete “${item.title}”? This can't be undone.`)) return;
    start(async () => {
      const res = await deleteItem(item.id);
      if (res.error) return setError(res.error);
      onDeleted(item.id);
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/50 sm:place-items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form onSubmit={submit} className="max-h-[92dvh] w-full max-w-lg space-y-4 overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl dark:bg-stone-900">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{item ? (canEdit ? `Edit ${noun}` : `${isMilestone ? "Milestone" : "Slot"} details`) : `New ${noun}`}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>

        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Title</span>
          <input autoFocus required maxLength={200} value={form.title} onChange={(e) => set("title", e.target.value)} disabled={!canEdit} className={inputCls} placeholder={isMilestone ? "e.g. Permit approved" : "e.g. Gates open"} />
        </label>

        {isMilestone ? (
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Date</span>
              <input type="date" required value={form.start_date} onChange={(e) => set("start_date", e.target.value)} disabled={!canEdit} className={inputCls} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Until <span className="font-normal text-stone-500 dark:text-stone-400">(optional)</span></span>
              <input type="date" min={form.start_date} value={form.end_date} onChange={(e) => set("end_date", e.target.value)} disabled={!canEdit} className={inputCls} />
            </label>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-3">
            <label className="col-span-3 block space-y-1.5 sm:col-span-1">
              <span className="text-sm font-medium">Day</span>
              <input type="date" required value={form.start_date} onChange={(e) => set("start_date", e.target.value)} disabled={!canEdit} className={inputCls} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Starts</span>
              <input type="time" required step={300} value={form.start_time} onChange={(e) => set("start_time", e.target.value)} disabled={!canEdit} className={inputCls} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Ends <span className="font-normal text-stone-500 dark:text-stone-400">(optional)</span></span>
              <input type="time" step={300} value={form.end_time} onChange={(e) => set("end_time", e.target.value)} disabled={!canEdit} className={inputCls} />
            </label>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Owner</span>
            <select value={form.owner_id} onChange={(e) => set("owner_id", e.target.value)} disabled={!canEdit} className={inputCls}>
              <option value="">Nobody yet</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>{memberName(m)}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Location</span>
            <input value={form.location} maxLength={200} onChange={(e) => set("location", e.target.value)} disabled={!canEdit} className={inputCls} placeholder="Optional" />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Notes</span>
          <textarea rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} disabled={!canEdit} className={inputCls} placeholder="Details, who needs to be there, links…" />
        </label>

        {isMilestone && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_done} onChange={(e) => set("is_done", e.target.checked)} disabled={!canEdit} className="size-4 accent-amber-500" />
            Completed
          </label>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}

        {canEdit ? (
          <div className="flex items-center gap-2 pt-1">
            {item && (
              <button type="button" onClick={remove} disabled={pending} className="mr-auto flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950">
                <Trash2 className="size-4" /> Delete
              </button>
            )}
            <button type="button" onClick={onClose} className={`${ghostBtn} ${item ? "" : "ml-auto"}`}>Cancel</button>
            <button disabled={pending} className={primaryBtn}>{pending ? "Saving…" : item ? "Save" : `Add ${noun}`}</button>
          </div>
        ) : (
          <p className="text-sm text-stone-500">You have read-only access, so you can&apos;t change the schedule.</p>
        )}
      </form>
    </div>
  );
}
