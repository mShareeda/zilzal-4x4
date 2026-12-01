import type { BoardColumn, Priority, Task, TeamMember } from "./types";

export const PRIORITIES: Priority[] = ["urgent", "high", "medium", "low"];
export const PRIORITY_LABELS: Record<Priority, string> = { urgent: "Urgent", high: "High", medium: "Medium", low: "Low" };
export const PRIORITY_RANK: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

const GAP = 1024;

/** A position that sorts between two neighbours (either may be missing). */
export function positionBetween(prev?: number, next?: number): number {
  if (prev !== undefined && next !== undefined) return (prev + next) / 2;
  if (prev !== undefined) return prev + GAP;
  if (next !== undefined) return next - GAP;
  return GAP;
}

export function sortColumns(columns: BoardColumn[]) {
  return [...columns].sort((a, b) => a.position - b.position);
}

export function sortByPosition(tasks: Task[]) {
  return [...tasks].sort((a, b) => a.position - b.position);
}

/** Today's date as YYYY-MM-DD in the viewer's own timezone. */
export function todayISO(now = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function addDaysISO(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number);
  return todayISO(new Date(y, m - 1, d + days));
}

export type DueState = "overdue" | "today" | "soon" | "later";

export function dueState(due: string | null, done: boolean, today = todayISO()): DueState | null {
  if (!due || done) return null;
  if (due < today) return "overdue";
  if (due === today) return "today";
  if (due <= addDaysISO(today, 3)) return "soon";
  return "later";
}

export function formatDue(due: string) {
  const [y, m, d] = due.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function memberName(m: Pick<TeamMember, "full_name" | "email">) {
  return m.full_name ?? m.email;
}

const LABEL_COLORS = [
  "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200",
  "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
  "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-200",
  "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200",
  "bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-200",
  "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-200",
];

export function labelColor(label: string) {
  let h = 0;
  for (const ch of label.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return LABEL_COLORS[h % LABEL_COLORS.length];
}
