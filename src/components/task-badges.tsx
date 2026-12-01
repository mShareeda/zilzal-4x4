import { CalendarDays } from "lucide-react";
import { PRIORITY_LABELS, dueState, formatDue, labelColor } from "@/lib/tasks";
import type { Priority } from "@/lib/types";

const PRIORITY_STYLES: Record<Priority, string> = {
  urgent: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200",
  high: "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-200",
  medium: "bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-300",
  low: "bg-stone-100 text-stone-500 dark:bg-stone-800/60 dark:text-stone-400",
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${PRIORITY_STYLES[priority]}`}>{PRIORITY_LABELS[priority]}</span>;
}

const DUE_STYLES = {
  overdue: "text-red-600 dark:text-red-400",
  today: "text-amber-600 dark:text-amber-400",
  soon: "text-amber-600 dark:text-amber-400",
  later: "text-stone-500 dark:text-stone-400",
};

export function DueBadge({ due, done, today }: { due: string | null; done: boolean; today?: string }) {
  if (!due) return null;
  const state = dueState(due, done, today) ?? "later";
  return (
    <span className={`inline-flex items-center gap-1 text-xs ${done ? "text-stone-500 dark:text-stone-400" : DUE_STYLES[state]}`}>
      <CalendarDays className="size-3.5" />
      {state === "overdue" ? "Overdue · " : state === "today" ? "Today · " : ""}
      {formatDue(due)}
    </span>
  );
}

export function LabelChip({ label }: { label: string }) {
  return <span className={`rounded px-1.5 py-0.5 text-xs ${labelColor(label)}`}>{label}</span>;
}
