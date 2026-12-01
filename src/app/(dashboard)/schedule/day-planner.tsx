"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Flag, LayoutGrid, List, MapPin, Printer } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { BrandLogo } from "@/components/brand-logo";
import { inputCls } from "@/components/ui";
import { fromMinutes, formatDate, formatDateLong, hhmm, layoutDay, slotRange, sortSlots } from "@/lib/schedule";
import { memberName, todayISO } from "@/lib/tasks";
import type { ScheduleItem, TeamMember } from "@/lib/types";
import { setItemTimes } from "./actions";

const PX_PER_HOUR = 64;
const PPM = PX_PER_HOUR / 60; // pixels per minute
const SNAP = 15; // minutes
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

type Props = {
  slots: ScheduleItem[];
  members: TeamMember[];
  eventDay: string | null;
  day: string;
  onDayChange: (day: string) => void;
  canEdit: boolean;
  onOpen: (item: ScheduleItem) => void;
  onAdd: (defaults: { date: string; start_time: string }) => void;
  onChanged: (item: ScheduleItem) => void;
};

type Drag = { id: string; mode: "move" | "resize"; startY: number; start: number; end: number; hasEnd: boolean; moved: boolean };

export function DayPlanner({ slots, members, eventDay, day, onDayChange, canEdit, onOpen, onAdd, onChanged }: Props) {
  const [mode, setMode] = useState<"grid" | "list">("grid");
  const [preview, setPreview] = useState<{ id: string; start: number; end: number } | null>(null);
  const [notice, setNotice] = useState<string>();
  const [now, setNow] = useState(() => new Date());
  const [, startTransition] = useTransition();
  const dragRef = useRef<Drag | null>(null);
  const suppressClick = useRef(false);

  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const today = todayISO(now);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const days = useMemo(() => [...new Set([...slots.map((s) => s.start_date), ...(eventDay ? [eventDay] : []), day])].sort(), [slots, eventDay, day]);
  const daySlots = useMemo(() => sortSlots(slots.filter((s) => s.start_date === day)), [slots, day]);
  const lanes = useMemo(() => layoutDay(daySlots), [daySlots]);

  const ranges = daySlots.map(slotRange);
  const startHour = clamp(Math.min(6, ...ranges.map((r) => Math.floor(r.start / 60))), 0, 23);
  const endHour = clamp(Math.max(22, ...ranges.map((r) => Math.ceil(r.end / 60))), startHour + 1, 24);
  const gridStart = startHour * 60;
  const gridEnd = endHour * 60;
  const height = (endHour - startHour) * PX_PER_HOUR;
  const hours = Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i);

  // ---- drag to move / resize (mouse and pen; touch scrolls, tap opens the editor) ----
  function compute(d: Drag, clientY: number) {
    const delta = Math.round((clientY - d.startY) / PPM / SNAP) * SNAP;
    if (d.mode === "move") {
      const len = d.end - d.start;
      const start = clamp(d.start + delta, gridStart, gridEnd - len);
      return { start, end: start + len };
    }
    return { start: d.start, end: clamp(d.end + delta, d.start + SNAP, gridEnd) };
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>, slot: ScheduleItem) {
    if (!canEdit || e.pointerType === "touch" || e.button !== 0) return;
    const { start, end } = slotRange(slot);
    const resize = (e.target as HTMLElement).dataset.handle === "resize";
    dragRef.current = { id: slot.id, mode: resize ? "resize" : "move", startY: e.clientY, start, end, hasEnd: !!slot.end_time, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = dragRef.current;
    if (!d) return;
    if (!d.moved && Math.abs(e.clientY - d.startY) < 4) return;
    d.moved = true;
    setPreview({ id: d.id, ...compute(d, e.clientY) });
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>, slot: ScheduleItem) {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d || !d.moved) return setPreview(null);

    suppressClick.current = true;
    setTimeout(() => (suppressClick.current = false), 0);
    const { start, end } = compute(d, e.clientY);
    setPreview(null);
    if (start === d.start && end === d.end) return;

    const startTime = fromMinutes(start);
    const endTime = d.hasEnd || d.mode === "resize" ? fromMinutes(end) : null;
    onChanged({ ...slot, start_time: `${startTime}:00`, end_time: endTime ? `${endTime}:00` : null });
    startTransition(async () => {
      const res = await setItemTimes(slot.id, startTime, endTime);
      if (res.error) {
        onChanged(slot);
        setNotice(res.error);
      } else if (res.item) onChanged(res.item);
    });
  }

  function cancelDrag() {
    dragRef.current = null;
    setPreview(null);
  }

  function print() {
    setMode("list");
    setTimeout(() => window.print(), 150);
  }

  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <div className="flex w-full min-w-0 gap-2 overflow-x-auto pb-1 sm:w-auto sm:flex-1">
          {days.map((d) => (
            <button
              key={d}
              onClick={() => onDayChange(d)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm ${d === day ? "border-amber-500 bg-amber-500 font-medium text-stone-950" : "border-stone-300 hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800"}`}
            >
              {d === eventDay && <Flag className="size-3.5 fill-current" />}
              {formatDate(d, { weekday: "short", day: "numeric", month: "short" })}
            </button>
          ))}
        </div>
        <input type="date" value={day} onChange={(e) => e.target.value && onDayChange(e.target.value)} className={`${inputCls} !w-auto`} aria-label="Jump to another day" />
        <div className="flex overflow-hidden rounded-lg border border-stone-300 dark:border-stone-700" role="group" aria-label="View">
          {([["grid", LayoutGrid, "Grid"], ["list", List, "List"]] as const).map(([m, Icon, label]) => (
            <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m} className={`flex items-center gap-1.5 px-3 py-2 text-sm ${mode === m ? "bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900" : "hover:bg-stone-100 dark:hover:bg-stone-800"}`}>
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
        <button onClick={print} className="flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-2 text-sm hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800">
          <Printer className="size-4" /> Print
        </button>
      </div>

      <div className="hidden items-center gap-4 print:flex">
        <BrandLogo width={110} eager />
        <h2 className="text-xl font-semibold">Zilzal Off Road · {formatDateLong(day)}</h2>
      </div>

      {notice && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200" role="status">
          {notice}
        </p>
      )}

      {mode === "grid" ? (
        <>
          {canEdit && <p className="text-xs text-stone-500 print:hidden">Drag a block to reschedule it, drag its bottom edge to change its length, or click an empty spot to add a slot.</p>}
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
            <div className="flex">
              <div className="relative w-14 shrink-0 border-r border-stone-200 dark:border-stone-800" style={{ height }}>
                {hours.slice(0, -1).map((h) => (
                  <span key={h} className="absolute right-2 -translate-y-1/2 text-xs tabular-nums text-stone-500 dark:text-stone-400" style={{ top: (h - startHour) * PX_PER_HOUR, display: h === startHour ? "none" : undefined }}>
                    {String(h).padStart(2, "0")}:00
                  </span>
                ))}
              </div>
              <div
                className={`relative min-w-0 flex-1 ${canEdit ? "cursor-cell" : ""}`}
                style={{ height }}
                onClick={(e) => {
                  if (!canEdit || e.target !== e.currentTarget) return;
                  const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                  onAdd({ date: day, start_time: fromMinutes(gridStart + Math.floor(y / PPM / 30) * 30) });
                }}
              >
                {hours.map((h) => (
                  <div key={h} className="pointer-events-none absolute inset-x-0 border-t border-stone-100 dark:border-stone-800" style={{ top: (h - startHour) * PX_PER_HOUR }} />
                ))}
                {day === today && nowMinutes >= gridStart && nowMinutes <= gridEnd && (
                  <div className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-red-500" style={{ top: (nowMinutes - gridStart) * PPM }}>
                    <span className="absolute -top-1.5 -left-1 size-2.5 rounded-full bg-red-500" />
                  </div>
                )}

                {daySlots.map((slot) => {
                  const base = slotRange(slot);
                  const live = preview?.id === slot.id ? preview : base;
                  const lane = lanes.get(slot.id) ?? { lane: 0, lanes: 1 };
                  const h = Math.max((live.end - live.start) * PPM, 24);
                  const person = slot.owner_id ? memberById.get(slot.owner_id) : undefined;
                  const dragging = preview?.id === slot.id;
                  return (
                    <div
                      key={slot.id}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onOpen(slot)}
                      onPointerDown={(e) => onPointerDown(e, slot)}
                      onPointerMove={onPointerMove}
                      onPointerUp={(e) => onPointerUp(e, slot)}
                      onPointerCancel={cancelDrag}
                      onClick={() => !suppressClick.current && onOpen(slot)}
                      className={`absolute select-none overflow-hidden rounded-lg border-l-4 border-amber-500 bg-amber-100 px-2 py-1 text-xs text-amber-950 dark:bg-amber-900/50 dark:text-amber-50 ${canEdit ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"} ${dragging ? "z-20 shadow-xl ring-2 ring-amber-500" : "hover:brightness-95"}`}
                      style={{
                        top: (live.start - gridStart) * PPM,
                        height: h,
                        left: `calc(${(lane.lane / lane.lanes) * 100}% + 2px)`,
                        width: `calc(${100 / lane.lanes}% - 4px)`,
                      }}
                    >
                      <div className="flex items-start gap-1">
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold leading-tight">{slot.title}</div>
                          {h >= 40 && (
                            <div className="truncate tabular-nums opacity-75">
                              {fromMinutes(live.start)}
                              {slot.end_time || dragging ? `–${fromMinutes(live.end)}` : ""}
                              {slot.location ? ` · ${slot.location}` : ""}
                            </div>
                          )}
                        </div>
                        {person && h >= 40 && <Avatar name={memberName(person)} src={person.avatar_url} size={20} />}
                      </div>
                      {canEdit && <div data-handle="resize" className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize" />}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          {daySlots.length === 0 && <p className="text-center text-sm text-stone-500">Nothing planned for this day yet.</p>}
        </>
      ) : (
        <ul className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white print:rounded-none print:border-0 dark:divide-stone-800 dark:border-stone-800 dark:bg-stone-900">
          {daySlots.length === 0 && <li className="p-8 text-center text-sm text-stone-500">{canEdit ? "Nothing planned for this day yet. Click “Add slot” to start the run-of-show." : "Nothing planned for this day yet."}</li>}
          {daySlots.map((slot) => {
            const person = slot.owner_id ? memberById.get(slot.owner_id) : undefined;
            return (
              <li key={slot.id}>
                <button onClick={() => onOpen(slot)} className="flex w-full items-start gap-4 p-3 text-left hover:bg-stone-50 sm:p-4 dark:hover:bg-stone-800/50">
                  <span className="w-24 shrink-0 text-sm font-semibold tabular-nums">
                    {hhmm(slot.start_time)}
                    {slot.end_time ? `–${hhmm(slot.end_time)}` : ""}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{slot.title}</span>
                    {(slot.location || slot.description) && (
                      <span className="mt-0.5 block text-sm text-stone-500">
                        {slot.location && <span className="mr-3 inline-flex items-center gap-1"><MapPin className="size-3" />{slot.location}</span>}
                        {slot.description}
                      </span>
                    )}
                  </span>
                  {person && <span className="text-sm text-stone-500">{memberName(person)}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
