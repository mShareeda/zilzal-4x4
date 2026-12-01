import type { ScheduleItem } from "./types";

// ---- time of day ("HH:MM") -------------------------------------------------

export const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : "");

export function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
}

export function fromMinutes(total: number): string {
  const m = Math.max(0, Math.min(23 * 60 + 59, Math.round(total)));
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export const DEFAULT_SLOT_MINUTES = 30;

/** Start/end of a run-of-show item in minutes; items with no end time show as a short block. */
export function slotRange(item: Pick<ScheduleItem, "start_time" | "end_time">) {
  const start = toMinutes(hhmm(item.start_time) || "00:00");
  const end = item.end_time ? toMinutes(hhmm(item.end_time)) : start + DEFAULT_SLOT_MINUTES;
  return { start, end: Math.max(end, start + 15) };
}

// ---- dates (YYYY-MM-DD, no timezone maths) ------------------------------------

const parse = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) {
  return parse(iso).toLocaleDateString("en-GB", opts);
}

export const formatDateLong = (iso: string) => formatDate(iso, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

export function formatDateRange(start: string, end: string | null) {
  if (!end || end === start) return formatDate(start);
  const s = parse(start);
  const e = parse(end);
  if (s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear()) {
    return `${s.getDate()}–${e.getDate()} ${s.toLocaleDateString("en-GB", { month: "short" })}`;
  }
  return `${formatDate(start)} – ${formatDate(end)}`;
}

export const monthLabel = (iso: string) => parse(iso).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

export function daysBetween(fromIso: string, toIso: string) {
  return Math.round((parse(toIso).getTime() - parse(fromIso).getTime()) / 86_400_000);
}

/** The calendar date of an instant, in the viewer's timezone. */
export function localDateOf(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function relativeDays(fromIso: string, toIso: string) {
  const n = daysBetween(fromIso, toIso);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

/** A milestone's last day. */
export const milestoneEnd = (m: Pick<ScheduleItem, "start_date" | "end_date">) => m.end_date ?? m.start_date;

// ---- sorting ----------------------------------------------------------------

export function sortMilestones(items: ScheduleItem[]) {
  return [...items].sort((a, b) => a.start_date.localeCompare(b.start_date) || milestoneEnd(a).localeCompare(milestoneEnd(b)) || a.title.localeCompare(b.title));
}

export function sortSlots(items: ScheduleItem[]) {
  return [...items].sort((a, b) => hhmm(a.start_time).localeCompare(hhmm(b.start_time)) || slotRange(a).end - slotRange(b).end);
}

// ---- overlap layout for the day grid ----------------------------------------------

/** Side-by-side lanes for items that overlap in time. */
export function layoutDay(items: ScheduleItem[]): Map<string, { lane: number; lanes: number }> {
  const out = new Map<string, { lane: number; lanes: number }>();
  const sorted = sortSlots(items);
  let cluster: { id: string; end: number; lane: number }[] = [];
  let clusterEnd = -1;

  const flush = () => {
    const lanes = cluster.reduce((max, c) => Math.max(max, c.lane + 1), 1);
    cluster.forEach((c) => out.set(c.id, { lane: c.lane, lanes }));
    cluster = [];
  };

  for (const item of sorted) {
    const { start, end } = slotRange(item);
    if (cluster.length && start >= clusterEnd) flush();
    // first lane whose last item has finished
    let lane = 0;
    while (cluster.some((c) => c.lane === lane && c.end > start)) lane++;
    cluster.push({ id: item.id, end, lane });
    clusterEnd = Math.max(clusterEnd, end);
  }
  flush();
  return out;
}
