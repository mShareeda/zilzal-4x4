"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowUp, Calendar, Check, ClipboardCopy, ExternalLink, ListTodo, MapPin, Pencil, Plus, UserPlus, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { ghostBtn, inputCls, primaryBtn } from "@/components/ui";
import { RichTextEditor } from "@/components/rich-text-editor";
import { useMeetingItems } from "@/components/use-meeting-items";
import { meetingTimeLabel, minutesAsText } from "@/lib/meetings";
import { isEmptyHtml, notesToEditorHtml } from "@/lib/minutes-shared";
import { formatDate, formatDateLong } from "@/lib/schedule";
import { memberName, positionBetween, todayISO } from "@/lib/tasks";
import type { Meeting, MeetingAttendee, MeetingItem, MeetingItemKind, TeamMember } from "@/lib/types";
import { MeetingDialog } from "../meeting-dialog";
import { addAttendee, addItem, createTaskFromAction, deleteItem, moveItem, removeAttendee, saveNotes, setItemDone, setPresent, updateItem, type ItemFields } from "../actions";

type LinkedTask = { id: string; title: string; column_id: string };
type ColumnLite = { id: string; name: string; is_done: boolean };

type Props = {
  initialMeeting: Meeting;
  initialItems: MeetingItem[];
  initialAttendees: MeetingAttendee[];
  members: TeamMember[];
  linkedTasks: LinkedTask[];
  columns: ColumnLite[];
  canEdit: boolean;
};

const card = "rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900";

export function MeetingDetail({ initialMeeting, initialItems, initialAttendees, members, linkedTasks, columns, canEdit }: Props) {
  const router = useRouter();
  const [meeting, setMeeting] = useState(initialMeeting);
  const { items, upsertItem, removeItem } = useMeetingItems(meeting.id, initialItems);
  const [attendees, setAttendees] = useState(initialAttendees);
  const [tasks, setTasks] = useState(() => new Map(linkedTasks.map((t) => [t.id, t])));
  const [editing, setEditing] = useState(false);
  const [itemDialog, setItemDialog] = useState<MeetingItem | null>(null);
  const [notice, setNotice] = useState<{ text: string; link?: boolean }>();
  const [copied, setCopied] = useState(false);
  const [draft, setDraft] = useState(() => notesToEditorHtml(initialMeeting.notes, initialMeeting.notes_format));
  const [, start] = useTransition();

  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const colById = useMemo(() => new Map(columns.map((c) => [c.id, c])), [columns]);
  const of = (kind: MeetingItemKind) => items.filter((i) => i.kind === kind).sort((a, b) => a.position - b.position);
  const agenda = of("agenda");
  const decisions = of("decision");
  const actions = of("action");
  const fail = (text: string) => setNotice({ text });

  // ---- attendees ------------------------------------------------------------------
  const invitedIds = new Set(attendees.map((a) => a.member_id));
  const notInvited = members.filter((m) => !invitedIds.has(m.id));

  function togglePresent(a: MeetingAttendee) {
    const next = { ...a, present: !a.present };
    setAttendees((prev) => prev.map((x) => (x.member_id === a.member_id ? next : x)));
    start(async () => {
      const res = await setPresent(meeting.id, a.member_id, next.present);
      if (res.error) {
        setAttendees((prev) => prev.map((x) => (x.member_id === a.member_id ? a : x)));
        fail(res.error);
      }
    });
  }

  function invite(memberId: string) {
    start(async () => {
      const res = await addAttendee(meeting.id, memberId);
      if (res.error) return fail(res.error);
      if (res.attendee) setAttendees((prev) => [...prev, res.attendee!]);
    });
  }

  function uninvite(a: MeetingAttendee) {
    setAttendees((prev) => prev.filter((x) => x.member_id !== a.member_id));
    start(async () => {
      const res = await removeAttendee(meeting.id, a.member_id);
      if (res.error) {
        setAttendees((prev) => [...prev, a]);
        fail(res.error);
      }
    });
  }

  // ---- items ----------------------------------------------------------------------
  async function add(kind: MeetingItemKind, fields: ItemFields): Promise<string | undefined> {
    const res = await addItem(meeting.id, kind, fields);
    if (res.error) return res.error;
    if (res.item) upsertItem(res.item);
  }

  function toggleDone(item: MeetingItem) {
    upsertItem({ ...item, is_done: !item.is_done });
    start(async () => {
      const res = await setItemDone(item.id, !item.is_done);
      if (res.error) {
        upsertItem(item);
        fail(res.error);
      } else if (res.item) upsertItem(res.item);
    });
  }

  function shift(item: MeetingItem, dir: -1 | 1) {
    const i = agenda.findIndex((a) => a.id === item.id);
    const neighbour = agenda[i + dir];
    if (!neighbour) return;
    const beyond = agenda[i + dir * 2];
    const position = dir === -1 ? positionBetween(beyond?.position, neighbour.position) : positionBetween(neighbour.position, beyond?.position);
    upsertItem({ ...item, position });
    start(async () => {
      const res = await moveItem(item.id, position);
      if (res.error) {
        upsertItem(item);
        fail(res.error);
      }
    });
  }

  function makeTask(item: MeetingItem) {
    start(async () => {
      const res = await createTaskFromAction(item.id);
      if (res.error) return fail(res.error);
      if (res.item) upsertItem(res.item);
      if (res.task) {
        const t = res.task;
        setTasks((prev) => new Map(prev).set(t.id, { id: t.id, title: t.title, column_id: t.column_id }));
        setNotice({ text: `Task created: “${t.title}”.`, link: true });
      }
    });
  }

  async function copyMinutes() {
    try {
      await navigator.clipboard.writeText(minutesAsText({ ...meeting, notes: isEmptyHtml(draft) ? null : draft, notes_format: "html" }, items, attendees, members));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      fail("Couldn't copy automatically. Your browser blocked clipboard access.");
    }
  }

  const agendaMinutes = agenda.reduce((sum, a) => sum + (a.duration_minutes ?? 0), 0);

  return (
    <div className="space-y-5">
      <Link href="/meetings" className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-900 dark:hover:text-white">
        <ArrowLeft className="size-4" /> All meetings
      </Link>

      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight">{meeting.title}</h1>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-stone-500">
              <span className="flex items-center gap-1.5"><Calendar className="size-4" />{formatDateLong(meeting.meeting_date)}{meetingTimeLabel(meeting) && ` · ${meetingTimeLabel(meeting)}`}</span>
              {meeting.location && <span className="flex items-center gap-1.5"><MapPin className="size-4" />{/^https?:\/\//.test(meeting.location) ? <a href={meeting.location} target="_blank" rel="noopener noreferrer" className="text-amber-600 underline">{meeting.location}</a> : meeting.location}</span>}
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={copyMinutes} className={`${ghostBtn} flex items-center gap-1.5`}>
              {copied ? <Check className="size-4 text-emerald-600" /> : <ClipboardCopy className="size-4" />} {copied ? "Copied" : "Copy minutes"}
            </button>
            {canEdit && (
              <button onClick={() => setEditing(true)} className={`${ghostBtn} flex items-center gap-1.5`}>
                <Pencil className="size-4" /> Edit
              </button>
            )}
          </div>
        </div>
      </section>

      {notice && (
        <p className="flex items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200" role="status">
          <span>
            {notice.text}{" "}
            {notice.link && <Link href="/kanban" className="font-medium underline">See it on the board</Link>}
          </span>
          <button onClick={() => setNotice(undefined)} aria-label="Dismiss"><X className="size-4" /></button>
        </p>
      )}

      {/* Attendees */}
      <section className={card}>
        <h2 className="mb-3 font-semibold">Attendees</h2>
        <div className="flex flex-wrap gap-2">
          {attendees.length === 0 && <p className="text-sm text-stone-500">Nobody invited yet.</p>}
          {attendees.map((a) => {
            const m = memberById.get(a.member_id);
            if (!m) return null;
            return (
              <span key={a.member_id} className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm ${a.present ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/30" : "border-stone-300 dark:border-stone-700"}`}>
                <button onClick={() => canEdit && togglePresent(a)} disabled={!canEdit} className="flex items-center gap-2" title={a.present ? "Present. Click to mark absent" : "Click to mark present"}>
                  <Avatar name={memberName(m)} src={m.avatar_url} size={24} />
                  {memberName(m)}
                  {a.present && <Check className="size-3.5 text-emerald-600" />}
                </button>
                {canEdit && (
                  <button onClick={() => uninvite(a)} className="text-stone-500 dark:text-stone-400 hover:text-red-600" aria-label={`Remove ${memberName(m)}`}><X className="size-3.5" /></button>
                )}
              </span>
            );
          })}
          {canEdit && notInvited.length > 0 && (
            <label className="flex items-center gap-1.5 rounded-full border border-dashed border-stone-300 px-3 py-1 text-sm text-stone-500 dark:border-stone-700">
              <UserPlus className="size-4" />
              <select value="" onChange={(e) => e.target.value && invite(e.target.value)} className="bg-transparent outline-none" aria-label="Invite someone">
                <option value="">Invite…</option>
                {notInvited.map((m) => (
                  <option key={m.id} value={m.id}>{memberName(m)}</option>
                ))}
              </select>
            </label>
          )}
        </div>
        {attendees.length > 0 && canEdit && <p className="mt-3 text-xs text-stone-500">Click a name to mark them present.</p>}
      </section>

      {/* Agenda */}
      <section className={card}>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-semibold">Agenda</h2>
          {agendaMinutes > 0 && <span className="text-xs text-stone-500">{agendaMinutes} min planned</span>}
        </div>
        <ul className="divide-y divide-stone-200 dark:divide-stone-800">
          {agenda.length === 0 && <li className="py-2 text-sm text-stone-500">No agenda items yet.</li>}
          {agenda.map((a, i) => (
            <li key={a.id} className="flex items-center gap-3 py-2.5">
              <button onClick={() => toggleDone(a)} disabled={!canEdit} aria-label={a.is_done ? "Mark as not covered" : "Mark as covered"} className={`grid size-5 shrink-0 place-items-center rounded-full border ${a.is_done ? "border-emerald-500 bg-emerald-500 text-white" : "border-stone-300 hover:border-amber-500 dark:border-stone-600"} disabled:cursor-not-allowed`}>
                {a.is_done && <Check className="size-3.5" />}
              </button>
              <span className="w-5 text-sm tabular-nums text-stone-500 dark:text-stone-400">{i + 1}.</span>
              <button onClick={() => setItemDialog(a)} className={`min-w-0 flex-1 text-left ${a.is_done ? "text-stone-500 dark:text-stone-400 line-through" : ""}`}>
                <span className="block font-medium">{a.title}</span>
                {a.details && <span className="block truncate text-sm text-stone-500">{a.details}</span>}
              </button>
              {a.duration_minutes && <span className="text-xs tabular-nums text-stone-500">{a.duration_minutes} min</span>}
              {canEdit && (
                <span className="flex">
                  <button onClick={() => shift(a, -1)} disabled={i === 0} className="rounded p-1 text-stone-500 dark:text-stone-400 hover:text-stone-900 disabled:opacity-30 dark:hover:text-white" aria-label="Move up"><ArrowUp className="size-4" /></button>
                  <button onClick={() => shift(a, 1)} disabled={i === agenda.length - 1} className="rounded p-1 text-stone-500 dark:text-stone-400 hover:text-stone-900 disabled:opacity-30 dark:hover:text-white" aria-label="Move down"><ArrowDown className="size-4" /></button>
                </span>
              )}
            </li>
          ))}
        </ul>
        {canEdit && <QuickAdd kind="agenda" members={members} onAdd={(f) => add("agenda", f)} />}
      </section>

      {/* Minutes */}
      <Minutes meeting={meeting} initialHtml={notesToEditorHtml(initialMeeting.notes, initialMeeting.notes_format)} draft={draft} setDraft={setDraft} canEdit={canEdit} onSaved={setMeeting} />

      {/* Decisions */}
      <section className={card}>
        <h2 className="mb-3 font-semibold">Decisions</h2>
        <ul className="divide-y divide-stone-200 dark:divide-stone-800">
          {decisions.length === 0 && <li className="py-2 text-sm text-stone-500">No decisions recorded yet.</li>}
          {decisions.map((d) => (
            <li key={d.id}>
              <button onClick={() => setItemDialog(d)} className="flex w-full items-start gap-3 py-2.5 text-left">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-amber-500" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{d.title}</span>
                  {d.details && <span className="block text-sm text-stone-500">{d.details}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {canEdit && <QuickAdd kind="decision" members={members} onAdd={(f) => add("decision", f)} />}
      </section>

      {/* Action items */}
      <section className={card}>
        <h2 className="mb-1 font-semibold">Action items</h2>
        <p className="mb-3 text-sm text-stone-500">Who does what, by when. Turn an action into a task and it appears on the Kanban board.</p>
        <ul className="divide-y divide-stone-200 dark:divide-stone-800">
          {actions.length === 0 && <li className="py-2 text-sm text-stone-500">No action items yet.</li>}
          {actions.map((a) => {
            const person = a.assignee_id ? memberById.get(a.assignee_id) : undefined;
            const task = a.task_id ? tasks.get(a.task_id) : undefined;
            const col = task ? colById.get(task.column_id) : undefined;
            const done = task ? !!col?.is_done : a.is_done;
            const overdue = !done && a.due_date && a.due_date < todayISO();
            return (
              <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
                <button onClick={() => !task && toggleDone(a)} disabled={!canEdit || !!task} aria-label={done ? "Mark as not done" : "Mark as done"} title={task ? "Status follows the task on the board" : undefined} className={`grid size-5 shrink-0 place-items-center rounded-full border ${done ? "border-emerald-500 bg-emerald-500 text-white" : "border-stone-300 hover:border-amber-500 dark:border-stone-600"} disabled:cursor-not-allowed`}>
                  {done && <Check className="size-3.5" />}
                </button>
                <button onClick={() => setItemDialog(a)} className="min-w-48 flex-1 text-left">
                  <span className={`block font-medium ${done ? "text-stone-500 dark:text-stone-400 line-through" : ""}`}>{a.title}</span>
                  <span className="flex flex-wrap items-center gap-x-3 text-xs text-stone-500">
                    {person && <span>{memberName(person)}</span>}
                    {a.due_date && <span className={overdue ? "font-medium text-red-600" : ""}>{overdue ? "Overdue · " : "Due "}{formatDate(a.due_date)}</span>}
                  </span>
                </button>
                {person && <Avatar name={memberName(person)} src={person.avatar_url} size={26} />}
                {task ? (
                  <Link href="/kanban" className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ${col?.is_done ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" : "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200"}`} title={task.title}>
                    <ExternalLink className="size-3" /> Task · {col?.name ?? "on board"}
                  </Link>
                ) : (
                  canEdit && (
                    <button onClick={() => makeTask(a)} className="flex items-center gap-1.5 rounded-lg border border-stone-300 px-2.5 py-1 text-xs hover:border-amber-500 hover:text-amber-700 dark:border-stone-700">
                      <ListTodo className="size-3.5" /> Create task
                    </button>
                  )
                )}
              </li>
            );
          })}
        </ul>
        {canEdit && <QuickAdd kind="action" members={members} onAdd={(f) => add("action", f)} />}
      </section>

      {editing && (
        <MeetingDialog meeting={meeting} defaultDate={meeting.meeting_date} members={members} canEdit={canEdit} onClose={() => setEditing(false)} onSaved={setMeeting} onDeleted={() => router.push("/meetings")} />
      )}
      {itemDialog && (
        <ItemDialog
          key={itemDialog.id}
          item={itemDialog}
          members={members}
          canEdit={canEdit}
          onClose={() => setItemDialog(null)}
          onSaved={upsertItem}
          onDeleted={removeItem}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function QuickAdd({ kind, members, onAdd }: { kind: MeetingItemKind; members: TeamMember[]; onAdd: (f: ItemFields) => Promise<string | undefined> }) {
  const [title, setTitle] = useState("");
  const [minutes, setMinutes] = useState("");
  const [assignee, setAssignee] = useState("");
  const [due, setDue] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setError(undefined);
    start(async () => {
      const err = await onAdd({
        title,
        duration_minutes: kind === "agenda" && minutes ? Number(minutes) : null,
        assignee_id: kind === "action" ? assignee || null : null,
        due_date: kind === "action" ? due || null : null,
      });
      if (err) return setError(err);
      setTitle("");
      setMinutes("");
      setDue("");
    });
  }

  const placeholder = kind === "agenda" ? "Add an agenda item…" : kind === "decision" ? "Record a decision…" : "Add an action item…";
  return (
    <form onSubmit={submit} className="mt-3 flex flex-wrap items-center gap-2">
      <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={500} placeholder={placeholder} className={`${inputCls} min-w-48 flex-1`} />
      {kind === "agenda" && <input type="number" min={1} max={600} value={minutes} onChange={(e) => setMinutes(e.target.value)} placeholder="Min" aria-label="Minutes" className={`${inputCls} !w-20`} />}
      {kind === "action" && (
        <>
          <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className={`${inputCls} !w-auto`} aria-label="Assign to">
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{memberName(m)}</option>
            ))}
          </select>
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={`${inputCls} !w-auto`} aria-label="Due date" />
        </>
      )}
      <button disabled={pending || !title.trim()} className={`${primaryBtn} flex items-center gap-1.5`}>
        <Plus className="size-4" /> Add
      </button>
      {error && <p className="w-full text-sm text-red-600">{error}</p>}
    </form>
  );
}

function Minutes({ meeting, initialHtml, draft, setDraft, canEdit, onSaved }: { meeting: Meeting; initialHtml: string; draft: string; setDraft: (v: string) => void; canEdit: boolean; onSaved: (m: Meeting) => void }) {
  // `baseline` is the editor's own version of what was loaded or last saved, so "unsaved changes" is exact.
  const [baseline, setBaseline] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState<string>();
  const dirty = baseline !== null && draft !== baseline;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function save() {
    if (!dirty || status === "saving") return;
    const html = draft;
    setStatus("saving");
    setError(undefined);
    const res = await saveNotes(meeting.id, html, meeting.updated_at);
    if (res.error || !res.meeting) {
      setStatus("error");
      return setError(res.error ?? "Couldn't save.");
    }
    onSaved(res.meeting);
    setBaseline(html);
    setStatus("saved");
  }

  return (
    <section className={card}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-semibold">Minutes</h2>
        {canEdit && (
          <div className="flex items-center gap-3 text-sm">
            <span className={status === "error" ? "text-red-600" : "text-stone-500"}>
              {status === "saving" ? "Saving…" : dirty ? "Unsaved changes" : status === "saved" ? "Saved" : ""}
            </span>
            <button onClick={save} disabled={!dirty || status === "saving"} className={primaryBtn}>Save minutes</button>
          </div>
        )}
      </div>
      {!canEdit && isEmptyHtml(draft) ? (
        <p className="text-sm text-stone-500">No minutes written yet.</p>
      ) : (
        <div onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s" && (e.preventDefault(), void save())}>
          <RichTextEditor
            initialHtml={initialHtml}
            editable={canEdit}
            placeholder="Write what was discussed. Use the toolbar for headings, lists and links. It saves when you click outside the box, or press Save."
            label="Meeting minutes"
            onReady={(html) => {
              setBaseline(html);
              setDraft(html);
            }}
            onChange={(html) => {
              setDraft(html);
              setStatus("idle");
            }}
            onBlur={() => void save()}
          />
        </div>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </section>
  );
}

function ItemDialog({ item, members, canEdit, onClose, onSaved, onDeleted }: { item: MeetingItem; members: TeamMember[]; canEdit: boolean; onClose: () => void; onSaved: (i: MeetingItem) => void; onDeleted: (id: string) => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [form, setForm] = useState({
    title: item.title,
    details: item.details ?? "",
    duration_minutes: item.duration_minutes ? String(item.duration_minutes) : "",
    assignee_id: item.assignee_id ?? "",
    due_date: item.due_date ?? "",
  });
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const label = item.kind === "agenda" ? "agenda item" : item.kind === "decision" ? "decision" : "action item";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    start(async () => {
      const res = await updateItem(item.id, item.kind, {
        title: form.title,
        details: form.details,
        duration_minutes: form.duration_minutes ? Number(form.duration_minutes) : null,
        assignee_id: form.assignee_id || null,
        due_date: form.due_date || null,
      });
      if (res.error) return setError(res.error);
      if (res.item) onSaved(res.item);
      onClose();
    });
  }

  function remove() {
    if (!confirm(`Delete this ${label}?`)) return;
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
          <h2 className="text-lg font-semibold capitalize">{canEdit ? `Edit ${label}` : label}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800" aria-label="Close"><X className="size-5" /></button>
        </div>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">{item.kind === "action" ? "What needs to be done?" : "Title"}</span>
          <input autoFocus required maxLength={500} value={form.title} onChange={(e) => set("title", e.target.value)} disabled={!canEdit} className={inputCls} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Details</span>
          <textarea rows={3} value={form.details} onChange={(e) => set("details", e.target.value)} disabled={!canEdit} className={inputCls} placeholder="Optional notes" />
        </label>
        {item.kind === "agenda" && (
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Time planned (minutes)</span>
            <input type="number" min={1} max={600} value={form.duration_minutes} onChange={(e) => set("duration_minutes", e.target.value)} disabled={!canEdit} className={`${inputCls} !w-32`} />
          </label>
        )}
        {item.kind === "action" && (
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Assigned to</span>
              <select value={form.assignee_id} onChange={(e) => set("assignee_id", e.target.value)} disabled={!canEdit} className={inputCls}>
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>{memberName(m)}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Due date</span>
              <input type="date" value={form.due_date} onChange={(e) => set("due_date", e.target.value)} disabled={!canEdit} className={inputCls} />
            </label>
            {item.task_id && <p className="col-span-2 text-xs text-stone-500">A task was already created from this action. Changes here don&apos;t update that task.</p>}
          </div>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        {canEdit ? (
          <div className="flex items-center gap-2">
            <button type="button" onClick={remove} disabled={pending} className="mr-auto rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950">Delete</button>
            <button type="button" onClick={onClose} className={ghostBtn}>Cancel</button>
            <button disabled={pending} className={primaryBtn}>{pending ? "Saving…" : "Save"}</button>
          </div>
        ) : (
          <p className="text-sm text-stone-500">You have read-only access.</p>
        )}
      </form>
    </div>
  );
}
