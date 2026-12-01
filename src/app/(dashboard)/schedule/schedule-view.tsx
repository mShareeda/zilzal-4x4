"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Plus, Route } from "lucide-react";
import { useScheduleData } from "@/components/use-schedule-data";
import { primaryBtn } from "@/components/ui";
import { localDateOf } from "@/lib/schedule";
import { todayISO } from "@/lib/tasks";
import type { ScheduleItem, ScheduleKind, TeamMember } from "@/lib/types";
import { DayPlanner } from "./day-planner";
import { ItemDialog } from "./item-dialog";
import { Timeline } from "./timeline";

type Tab = "timeline" | "day";
type Props = { initialItems: ScheduleItem[]; members: TeamMember[]; eventDate: string | null; canEdit: boolean; initialTab: Tab };

export function ScheduleView(props: Props) {
  // Dates depend on the viewer's timezone, so render on the client only (avoids hydration mismatches).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div className="h-64 animate-pulse rounded-2xl bg-stone-200/60 dark:bg-stone-900" />;
  return <Loaded {...props} />;
}

function Loaded({ initialItems, members, eventDate, canEdit, initialTab }: Props) {
  const { items, upsertItem, removeItem } = useScheduleData(initialItems);
  const [tab, setTab] = useState<Tab>(initialTab);
  const eventDay = useMemo(() => (eventDate ? localDateOf(eventDate) : null), [eventDate]);
  const milestones = useMemo(() => items.filter((i) => i.kind === "milestone"), [items]);
  const slots = useMemo(() => items.filter((i) => i.kind === "run_of_show"), [items]);
  const [day, setDay] = useState(() => eventDay ?? [...initialItems.filter((i) => i.kind === "run_of_show").map((i) => i.start_date)].sort()[0] ?? todayISO());
  const [dialog, setDialog] = useState<{ kind: ScheduleKind; item: ScheduleItem | null; defaults: { date: string; start_time?: string } } | null>(null);

  function selectTab(next: Tab) {
    setTab(next);
    window.history.replaceState(null, "", next === "day" ? "?tab=day" : window.location.pathname);
  }

  const tabs: [Tab, string, typeof Route][] = [
    ["timeline", "Project timeline", Route],
    ["day", "Event-day plan", CalendarClock],
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="inline-flex rounded-xl bg-stone-200/70 p-1 dark:bg-stone-900" role="tablist">
          {tabs.map(([key, label, Icon]) => (
            <button
              key={key}
              role="tab"
              aria-selected={tab === key}
              onClick={() => selectTab(key)}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm ${tab === key ? "bg-white font-medium shadow-sm dark:bg-stone-800" : "text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white"}`}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
        {canEdit && (
          <button
            onClick={() => setDialog(tab === "timeline" ? { kind: "milestone", item: null, defaults: { date: todayISO() } } : { kind: "run_of_show", item: null, defaults: { date: day } })}
            className={`${primaryBtn} flex items-center gap-1.5`}
          >
            <Plus className="size-4" /> {tab === "timeline" ? "Add milestone" : "Add slot"}
          </button>
        )}
      </div>

      {tab === "timeline" ? (
        <Timeline
          milestones={milestones}
          members={members}
          eventDay={eventDay}
          canEdit={canEdit}
          onOpen={(item) => setDialog({ kind: "milestone", item, defaults: { date: item.start_date } })}
          onChanged={upsertItem}
          onGoToDay={() => {
            if (eventDay) setDay(eventDay);
            selectTab("day");
          }}
        />
      ) : (
        <DayPlanner
          slots={slots}
          members={members}
          eventDay={eventDay}
          day={day}
          onDayChange={setDay}
          canEdit={canEdit}
          onOpen={(item) => setDialog({ kind: "run_of_show", item, defaults: { date: item.start_date } })}
          onAdd={(defaults) => setDialog({ kind: "run_of_show", item: null, defaults })}
          onChanged={upsertItem}
        />
      )}

      {dialog && (
        <ItemDialog
          key={dialog.item?.id ?? "new"}
          kind={dialog.kind}
          item={dialog.item}
          defaults={dialog.defaults}
          members={members}
          canEdit={canEdit}
          onClose={() => setDialog(null)}
          onSaved={upsertItem}
          onDeleted={removeItem}
        />
      )}
    </div>
  );
}
