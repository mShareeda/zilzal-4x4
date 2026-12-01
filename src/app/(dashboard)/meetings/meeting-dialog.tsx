"use client";

import { useEffect, useState, useTransition } from "react";
import { Trash2, X } from "lucide-react";
import { ghostBtn, inputCls, primaryBtn } from "@/components/ui";
import { hhmm } from "@/lib/schedule";
import { memberName } from "@/lib/tasks";
import type { Meeting, TeamMember } from "@/lib/types";
import { createMeeting, deleteMeeting, updateMeeting } from "./actions";

type Props = {
  meeting: Meeting | null; // null = creating
  defaultDate: string;
  members: TeamMember[];
  canEdit: boolean;
  onClose: () => void;
  onCreated?: (id: string) => void;
  onSaved?: (meeting: Meeting) => void;
  onDeleted?: () => void;
};

export function MeetingDialog({ meeting, defaultDate, members, canEdit, onClose, onCreated, onSaved, onDeleted }: Props) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [form, setForm] = useState({
    title: meeting?.title ?? "",
    meeting_date: meeting?.meeting_date ?? defaultDate,
    start_time: hhmm(meeting?.start_time),
    end_time: hhmm(meeting?.end_time),
    location: meeting?.location ?? "",
  });
  const [invited, setInvited] = useState<Set<string>>(() => new Set(members.map((m) => m.id)));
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
      if (meeting) {
        const res = await updateMeeting(meeting.id, form);
        if (res.error) return setError(res.error);
        if (res.meeting) onSaved?.(res.meeting);
        onClose();
      } else {
        const res = await createMeeting({ ...form, attendee_ids: [...invited] });
        if (res.error) return setError(res.error);
        if (res.id) onCreated?.(res.id);
      }
    });
  }

  function remove() {
    if (!meeting || !confirm(`Delete “${meeting.title}” with its agenda, minutes and action items? This can't be undone.`)) return;
    start(async () => {
      const res = await deleteMeeting(meeting.id);
      if (res.error) return setError(res.error);
      onDeleted?.();
    });
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/50 sm:place-items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form onSubmit={submit} className="max-h-[92dvh] w-full max-w-lg space-y-4 overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl dark:bg-stone-900">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{meeting ? "Edit meeting" : "New meeting"}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>

        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Title</span>
          <input autoFocus required maxLength={200} value={form.title} onChange={(e) => set("title", e.target.value)} disabled={!canEdit} className={inputCls} placeholder="e.g. Weekly organising committee" />
        </label>

        <div className="grid grid-cols-3 gap-3">
          <label className="col-span-3 block space-y-1.5 sm:col-span-1">
            <span className="text-sm font-medium">Date</span>
            <input type="date" required value={form.meeting_date} onChange={(e) => set("meeting_date", e.target.value)} disabled={!canEdit} className={inputCls} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Starts</span>
            <input type="time" step={300} value={form.start_time} onChange={(e) => set("start_time", e.target.value)} disabled={!canEdit} className={inputCls} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Ends</span>
            <input type="time" step={300} value={form.end_time} onChange={(e) => set("end_time", e.target.value)} disabled={!canEdit} className={inputCls} />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Location or link</span>
          <input maxLength={200} value={form.location} onChange={(e) => set("location", e.target.value)} disabled={!canEdit} className={inputCls} placeholder="Office, Google Meet link…" />
        </label>

        {!meeting && (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Who&apos;s invited?</legend>
            <div className="flex flex-wrap gap-2">
              {members.map((m) => {
                const on = invited.has(m.id);
                return (
                  <button
                    type="button"
                    key={m.id}
                    aria-pressed={on}
                    onClick={() => setInvited((prev) => { const next = new Set(prev); if (on) next.delete(m.id); else next.add(m.id); return next; })}
                    className={`rounded-full border px-3 py-1 text-sm ${on ? "border-amber-500 bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100" : "border-stone-300 text-stone-500 dark:border-stone-700"}`}
                  >
                    {memberName(m)}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}

        {canEdit ? (
          <div className="flex items-center gap-2 pt-1">
            {meeting && (
              <button type="button" onClick={remove} disabled={pending} className="mr-auto flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950">
                <Trash2 className="size-4" /> Delete
              </button>
            )}
            <button type="button" onClick={onClose} className={`${ghostBtn} ${meeting ? "" : "ml-auto"}`}>Cancel</button>
            <button disabled={pending} className={primaryBtn}>{pending ? "Saving…" : meeting ? "Save" : "Create meeting"}</button>
          </div>
        ) : (
          <p className="text-sm text-stone-500">You have read-only access, so you can&apos;t change meetings.</p>
        )}
      </form>
    </div>
  );
}
