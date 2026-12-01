"use client";

import { Fragment, useMemo, useState, useTransition } from "react";
import { Check, Flag, MapPin } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { daysBetween, formatDate, formatDateRange, milestoneEnd, monthLabel, relativeDays, sortMilestones } from "@/lib/schedule";
import { memberName, todayISO } from "@/lib/tasks";
import type { ScheduleItem, TeamMember } from "@/lib/types";
import { setItemDone } from "./actions";

type Props = {
  milestones: ScheduleItem[];
  members: TeamMember[];
  eventDay: string | null;
  canEdit: boolean;
  onOpen: (item: ScheduleItem) => void;
  onChanged: (item: ScheduleItem) => void;
  onGoToDay: () => void;
};

type Row = { type: "item"; date: string; item: ScheduleItem } | { type: "event"; date: string };

export function Timeline({ milestones, members, eventDay, canEdit, onOpen, onChanged, onGoToDay }: Props) {
  const [hideDone, setHideDone] = useState(false);
  const [error, setError] = useState<string>();
  const [, start] = useTransition();
  const today = todayISO();
  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const visible = useMemo(() => sortMilestones(milestones).filter((m) => !(hideDone && m.is_done)), [milestones, hideDone]);
  const doneCount = milestones.filter((m) => m.is_done).length;

  const rows: Row[] = useMemo(() => {
    const list: Row[] = visible.map((item) => ({ type: "item", date: item.start_date, item }));
    if (eventDay) {
      const at = list.findIndex((r) => r.date > eventDay);
      list.splice(at === -1 ? list.length : at, 0, { type: "event", date: eventDay });
    }
    return list;
  }, [visible, eventDay]);

  function toggle(item: ScheduleItem) {
    const next = !item.is_done;
    onChanged({ ...item, is_done: next });
    start(async () => {
      const res = await setItemDone(item.id, next);
      if (res.error) {
        onChanged(item);
        setError(res.error);
      } else if (res.item) onChanged(res.item);
    });
  }

  // ---- runway ------------------------------------------------------------------
  const dates = [today, ...milestones.flatMap((m) => [m.start_date, milestoneEnd(m)]), ...(eventDay ? [eventDay] : [])].sort();
  const first = dates[0];
  const last = dates[dates.length - 1];
  const span = Math.max(1, daysBetween(first, last));
  const pct = (d: string) => `${(daysBetween(first, d) / span) * 100}%`;
  const showRunway = milestones.length > 0 || eventDay;

  const dotColor = (m: ScheduleItem) => (m.is_done ? "bg-emerald-500" : milestoneEnd(m) < today ? "bg-red-500" : "bg-amber-500");

  return (
    <div className="space-y-4">
      {showRunway && (
        <section className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold">Runway to event day</h2>
            <p className="text-sm text-stone-500">
              {eventDay ? (daysBetween(today, eventDay) >= 0 ? `${daysBetween(today, eventDay)} days to go` : "Event day has passed") : "Set the event date in Settings to see the countdown"}
              {milestones.length > 0 && ` · ${doneCount} of ${milestones.length} milestones done`}
            </p>
          </div>
          <div className="relative mx-2 mb-6 mt-8 h-1.5 rounded-full bg-stone-200 dark:bg-stone-800">
            {milestones.map((m) => (
              <span
                key={m.id}
                title={`${m.title} · ${formatDateRange(m.start_date, m.end_date)}`}
                className={`absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white dark:ring-stone-900 ${dotColor(m)}`}
                style={{ left: pct(m.start_date) }}
              />
            ))}
            <span className="absolute top-1/2 -translate-x-1/2" style={{ left: pct(today) }} title={`Today · ${formatDate(today)}`}>
              <span className="absolute -top-7 -translate-x-1/2 whitespace-nowrap rounded bg-stone-900 px-1.5 py-0.5 text-[10px] text-white dark:bg-stone-100 dark:text-stone-900">Today</span>
              <span className="block h-5 w-0.5 -translate-y-1/2 bg-stone-900 dark:bg-stone-100" />
            </span>
            {eventDay && (
              <span className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-amber-500" style={{ left: pct(eventDay) }} title={`Event day · ${formatDate(eventDay)}`}>
                <Flag className="size-5 fill-current" />
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-stone-500">
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-amber-500" /> Upcoming</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-emerald-500" /> Done</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-red-500" /> Overdue</span>
          </div>
        </section>
      )}

      {error && <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200" role="status">{error}</p>}

      {doneCount > 0 && (
        <label className="flex items-center gap-2 text-sm text-stone-600 dark:text-stone-400">
          <input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} className="size-4 accent-amber-500" />
          Hide completed milestones
        </label>
      )}

      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
        {rows.length === 0 && (
          <p className="p-8 text-center text-sm text-stone-500">
            {milestones.length === 0 ? (canEdit ? "No milestones yet. Click “Add milestone” to plan the first deadline." : "No milestones yet.") : "Everything is done. 🎉"}
          </p>
        )}
        {rows.map((row, i) => {
          const newMonth = i === 0 || monthLabel(rows[i - 1].date) !== monthLabel(row.date);
          return (
            <Fragment key={row.type === "event" ? "event" : row.item.id}>
              {newMonth && (
                <h3 className="border-b border-stone-200 bg-stone-50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-stone-500 dark:border-stone-800 dark:bg-stone-950/50">
                  {monthLabel(row.date)}
                </h3>
              )}
              {row.type === "event" ? (
                <button onClick={onGoToDay} className="flex w-full items-center gap-3 border-b border-stone-200 bg-amber-50 p-3 text-left last:border-b-0 sm:p-4 dark:border-stone-800 dark:bg-amber-950/30">
                  <span className="w-16 shrink-0 text-sm font-semibold text-amber-700 dark:text-amber-300">{formatDate(row.date)}</span>
                  <Flag className="size-4 shrink-0 fill-current text-amber-500" />
                  <span className="flex-1 font-semibold">Event day</span>
                  <span className="text-xs text-amber-700 dark:text-amber-300">Open the day plan →</span>
                </button>
              ) : (
                <MilestoneRow item={row.item} today={today} person={row.item.owner_id ? memberById.get(row.item.owner_id) : undefined} canEdit={canEdit} onOpen={() => onOpen(row.item)} onToggle={() => toggle(row.item)} />
              )}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

function MilestoneRow({ item, today, person, canEdit, onOpen, onToggle }: { item: ScheduleItem; today: string; person?: TeamMember; canEdit: boolean; onOpen: () => void; onToggle: () => void }) {
  const end = milestoneEnd(item);
  const overdue = !item.is_done && end < today;
  const ongoing = !item.is_done && item.start_date <= today && end >= today;
  return (
    <div className="flex items-start gap-3 border-b border-stone-200 p-3 last:border-b-0 sm:items-center sm:p-4 dark:border-stone-800">
      <button
        onClick={onToggle}
        disabled={!canEdit}
        aria-label={item.is_done ? "Reopen milestone" : "Mark milestone as done"}
        className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border transition sm:mt-0 ${item.is_done ? "border-emerald-500 bg-emerald-500 text-white" : "border-stone-300 hover:border-amber-500 dark:border-stone-600"} disabled:cursor-not-allowed`}
      >
        {item.is_done && <Check className="size-3.5" />}
      </button>
      <span className="w-16 shrink-0 text-sm tabular-nums text-stone-500">{formatDateRange(item.start_date, item.end_date)}</span>
      <button onClick={onOpen} className="min-w-0 flex-1 space-y-1 text-left">
        <div className={`font-medium ${item.is_done ? "text-stone-500 dark:text-stone-400 line-through" : ""}`}>{item.title}</div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-stone-500">
          {overdue && <span className="font-medium text-red-600">Overdue · {relativeDays(today, end)}</span>}
          {ongoing && <span className="font-medium text-amber-600">In progress · ends {relativeDays(today, end)}</span>}
          {!item.is_done && !overdue && !ongoing && <span>{relativeDays(today, item.start_date)}</span>}
          {item.location && (
            <span className="flex items-center gap-1"><MapPin className="size-3" />{item.location}</span>
          )}
        </div>
      </button>
      {person && (
        <span title={memberName(person)}>
          <Avatar name={memberName(person)} src={person.avatar_url} size={28} />
        </span>
      )}
    </div>
  );
}
