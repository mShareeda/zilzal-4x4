"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ClipboardCheck, MapPin, Plus, Search } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { inputCls, primaryBtn } from "@/components/ui";
import { meetingTimeLabel } from "@/lib/meetings";
import { formatDate, relativeDays } from "@/lib/schedule";
import { memberName, todayISO } from "@/lib/tasks";
import type { Meeting, TeamMember } from "@/lib/types";
import { MeetingDialog } from "./meeting-dialog";

export type MeetingRow = {
  meeting_attendees: { member_id: string }[];
  meeting_items: { kind: "agenda" | "decision" | "action"; is_done: boolean }[];
};

type Props = { meetings: (Meeting & MeetingRow)[]; members: TeamMember[]; canEdit: boolean };

export function MeetingsView(props: Props) {
  // "Upcoming" vs "past" depends on the viewer's date, so render on the client only.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div className="h-64 animate-pulse rounded-2xl bg-stone-200/60 dark:bg-stone-900" />;
  return <Loaded {...props} />;
}

function Loaded({ meetings, members, canEdit }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const today = todayISO();
  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const { upcoming, past } = useMemo(() => {
    const up = meetings.filter((m) => m.meeting_date >= today).sort((a, b) => a.meeting_date.localeCompare(b.meeting_date) || (a.start_time ?? "").localeCompare(b.start_time ?? ""));
    const pa = meetings.filter((m) => m.meeting_date < today).sort((a, b) => b.meeting_date.localeCompare(a.meeting_date) || (b.start_time ?? "").localeCompare(a.start_time ?? ""));
    return { upcoming: up, past: pa };
  }, [meetings, today]);

  const needle = q.trim().toLowerCase();
  const list = (tab === "upcoming" ? upcoming : past).filter((m) => !needle || `${m.title} ${m.location ?? ""}`.toLowerCase().includes(needle));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-xl bg-stone-200/70 p-1 dark:bg-stone-900" role="tablist">
          {([["upcoming", `Upcoming (${upcoming.length})`], ["past", `Past (${past.length})`]] as const).map(([key, label]) => (
            <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`rounded-lg px-3.5 py-2 text-sm ${tab === key ? "bg-white font-medium shadow-sm dark:bg-stone-800" : "text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white"}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-500 dark:text-stone-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search meetings…" className={`${inputCls} pl-9`} />
        </div>
        {canEdit && (
          <button onClick={() => setCreating(true)} className={`${primaryBtn} flex items-center gap-1.5`}>
            <Plus className="size-4" /> New meeting
          </button>
        )}
      </div>

      <ul className="space-y-3">
        {list.length === 0 && (
          <li className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500 dark:border-stone-700 dark:bg-stone-900">
            {needle ? "No meetings match your search." : tab === "upcoming" ? (canEdit ? "No upcoming meetings. Click “New meeting” to plan one." : "No upcoming meetings.") : "No past meetings yet."}
          </li>
        )}
        {list.map((m) => {
          const agenda = m.meeting_items.filter((i) => i.kind === "agenda").length;
          const decisions = m.meeting_items.filter((i) => i.kind === "decision").length;
          const actions = m.meeting_items.filter((i) => i.kind === "action");
          const openActions = actions.filter((a) => !a.is_done).length;
          const people = m.meeting_attendees.map((a) => memberById.get(a.member_id)).filter((p): p is TeamMember => !!p);
          const isPast = m.meeting_date < today;
          const [, mon, day] = m.meeting_date.split("-");
          return (
            <li key={m.id}>
              <Link href={`/meetings/${m.id}`} className="flex gap-4 rounded-2xl border border-stone-200 bg-white p-4 hover:border-amber-400 dark:border-stone-800 dark:bg-stone-900">
                <div className="w-14 shrink-0 rounded-xl bg-stone-100 py-2 text-center dark:bg-stone-800">
                  <div className="text-xl font-semibold leading-none tabular-nums">{Number(day)}</div>
                  <div className="mt-1 text-xs uppercase text-stone-500">{formatDate(`${m.meeting_date.slice(0, 4)}-${mon}-01`, { month: "short" })}</div>
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h2 className="truncate font-semibold">{m.title}</h2>
                    <span className="text-xs text-stone-500">{relativeDays(today, m.meeting_date)}</span>
                    {isPast && !m.notes?.trim() && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">No minutes yet</span>}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-stone-500">
                    {meetingTimeLabel(m) && <span className="tabular-nums">{meetingTimeLabel(m)}</span>}
                    {m.location && <span className="flex items-center gap-1"><MapPin className="size-3.5" />{m.location}</span>}
                    {agenda > 0 && <span>{agenda} agenda item{agenda === 1 ? "" : "s"}</span>}
                    {decisions > 0 && <span>{decisions} decision{decisions === 1 ? "" : "s"}</span>}
                    {actions.length > 0 && (
                      <span className="flex items-center gap-1"><ClipboardCheck className="size-3.5" />{openActions > 0 ? `${openActions} open action${openActions === 1 ? "" : "s"}` : "all actions done"}</span>
                    )}
                  </div>
                </div>
                {people.length > 0 && (
                  <div className="hidden items-center -space-x-2 sm:flex" title={people.map(memberName).join(", ")}>
                    {people.slice(0, 4).map((p) => (
                      <span key={p.id} className="rounded-full ring-2 ring-white dark:ring-stone-900"><Avatar name={memberName(p)} src={p.avatar_url} size={28} /></span>
                    ))}
                    {people.length > 4 && <span className="grid size-7 place-items-center rounded-full bg-stone-200 text-xs ring-2 ring-white dark:bg-stone-700 dark:ring-stone-900">+{people.length - 4}</span>}
                  </div>
                )}
              </Link>
            </li>
          );
        })}
      </ul>

      {creating && <MeetingDialog meeting={null} defaultDate={today} members={members} canEdit={canEdit} onClose={() => setCreating(false)} onCreated={(id) => router.push(`/meetings/${id}`)} />}
    </div>
  );
}
