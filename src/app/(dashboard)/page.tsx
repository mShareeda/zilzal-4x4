import Link from "next/link";
import { CalendarDays, MapPin, Users } from "lucide-react";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActivityEntry, BoardColumn, EventSettings } from "@/lib/types";
import { PRIORITY_RANK } from "@/lib/tasks";
import { DueBadge, PriorityBadge } from "@/components/task-badges";
import { formatDateRange, hhmm, relativeDays } from "@/lib/schedule";
import { Countdown } from "@/components/countdown";
import { ActivityFeed } from "@/components/activity-feed";
import { NAV_ITEMS } from "@/components/nav-items";

export const metadata = { title: "Overview · Zilzal Off Road" };

export default async function OverviewPage() {
  const member = await requireMember();
  const isAdmin = member.role === "admin";
  const supabase = await createClient();
  const [{ data: settings }, { count: teamCount }, { data: activity }, { data: columnRows }, { data: taskRows }, { data: upcoming }, { data: nextMeetings }] = await Promise.all([
    supabase.from("event_settings").select("*").eq("id", 1).maybeSingle<EventSettings>(),
    supabase.from("members").select("id", { count: "exact", head: true }),
    // Recent updates are for admins only. The database enforces this too; skipping the query just saves a round trip.
    isAdmin ? supabase.from("activity_log").select("*").order("created_at", { ascending: false }).limit(15) : Promise.resolve({ data: [] as ActivityEntry[] }),
    supabase.from("board_columns").select("id, is_done"),
    supabase.from("tasks").select("id, title, column_id, priority, due_date, assignee_id"),
    supabase.from("schedule_items").select("id, title, start_date, end_date").eq("kind", "milestone").eq("is_done", false).order("start_date").limit(4),
    supabase.from("meetings").select("id, title, meeting_date, start_time, location").gte("meeting_date", new Date().toISOString().slice(0, 10)).order("meeting_date").order("start_time").limit(3),
  ]);

  const doneColumns = new Set(((columnRows ?? []) as Pick<BoardColumn, "id" | "is_done">[]).filter((c) => c.is_done).map((c) => c.id));
  const allTasks = taskRows ?? [];
  const openTasks = allTasks.filter((t) => !doneColumns.has(t.column_id));
  const today = new Date().toISOString().slice(0, 10);
  const weekEnd = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
  const overdue = openTasks.filter((t) => t.due_date && t.due_date < today).length;
  const dueSoon = openTasks.filter((t) => t.due_date && t.due_date >= today && t.due_date <= weekEnd).length;
  const progress = allTasks.length ? Math.round(((allTasks.length - openTasks.length) / allTasks.length) * 100) : 0;
  const myTasks = openTasks
    .filter((t) => t.assignee_id === member.id)
    .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || PRIORITY_RANK[a.priority as keyof typeof PRIORITY_RANK] - PRIORITY_RANK[b.priority as keyof typeof PRIORITY_RANK])
    .slice(0, 5);

  const firstName = (member.full_name ?? member.email).split(/[\s@]/)[0];
  const eventDate = settings?.event_date ? new Date(settings.event_date) : null;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-stone-500 dark:text-stone-400">Welcome back, {firstName}</p>
        <h1 className="text-2xl font-semibold tracking-tight">{settings?.event_name ?? "Zilzal Off Road"}</h1>
      </div>

      <section className="relative overflow-hidden rounded-2xl bg-stone-950 p-6 text-white sm:p-8">
        <div className="absolute -right-16 -top-16 size-64 rounded-full bg-amber-500/20 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-widest text-amber-400">Event countdown</p>
            {eventDate ? (
              <Countdown target={eventDate.toISOString()} />
            ) : (
              <p className="text-lg text-stone-300">
                No event date yet.{" "}
                {member.role === "admin" ? (
                  <Link href="/settings" className="text-amber-400 underline underline-offset-4">
                    Set it in Settings
                  </Link>
                ) : (
                  "An admin can set it in Settings."
                )}
              </p>
            )}
          </div>
          <div className="space-y-1.5 text-sm text-stone-300">
            {eventDate && (
              <p className="flex items-center gap-2">
                <CalendarDays className="size-4 text-amber-400" />
                {eventDate.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              </p>
            )}
            {settings?.location && (
              <p className="flex items-center gap-2">
                <MapPin className="size-4 text-amber-400" />
                {settings.location}
              </p>
            )}
            <p className="flex items-center gap-2">
              <Users className="size-4 text-amber-400" />
              {teamCount ?? 0} team member{teamCount === 1 ? "" : "s"}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Open tasks", openTasks.length, ""],
          ["Overdue", overdue, overdue ? "text-red-600" : ""],
          ["Due in 7 days", dueSoon, ""],
          ["Completed", `${progress}%`, "text-emerald-600"],
        ].map(([label, value, cls]) => (
          <Link key={label as string} href="/tasks" className="rounded-xl border border-stone-200 bg-white p-4 hover:border-amber-400 dark:border-stone-800 dark:bg-stone-900">
            <div className={`text-2xl font-semibold tabular-nums ${cls}`}>{value}</div>
            <div className="text-xs text-stone-500">{label}</div>
          </Link>
        ))}
      </div>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">My open tasks</h2>
          <Link href="/kanban" className="text-sm text-amber-600 hover:underline">Open board</Link>
        </div>
        {myTasks.length === 0 ? (
          <p className="text-sm text-stone-500">Nothing assigned to you right now.</p>
        ) : (
          <ul className="divide-y divide-stone-200 dark:divide-stone-800">
            {myTasks.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                <Link href="/tasks" className="min-w-0 flex-1 truncate font-medium hover:underline">{t.title}</Link>
                <PriorityBadge priority={t.priority} />
                <DueBadge due={t.due_date} done={false} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Upcoming milestones</h2>
            <Link href="/schedule" className="text-sm text-amber-600 hover:underline">Open schedule</Link>
          </div>
          {(upcoming ?? []).length === 0 ? (
            <p className="text-sm text-stone-500">No open milestones. Add them on the Schedule page.</p>
          ) : (
            <ul className="divide-y divide-stone-200 dark:divide-stone-800">
              {(upcoming ?? []).map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                  <span className="w-20 shrink-0 tabular-nums text-stone-500">{formatDateRange(m.start_date, m.end_date)}</span>
                  <Link href="/schedule" className="min-w-0 flex-1 truncate font-medium hover:underline">{m.title}</Link>
                  <span className={`text-xs ${(m.end_date ?? m.start_date) < today ? "font-medium text-red-600" : "text-stone-500"}`}>{relativeDays(today, m.start_date)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Next meetings</h2>
            <Link href="/meetings" className="text-sm text-amber-600 hover:underline">All meetings</Link>
          </div>
          {(nextMeetings ?? []).length === 0 ? (
            <p className="text-sm text-stone-500">No meetings scheduled.</p>
          ) : (
            <ul className="divide-y divide-stone-200 dark:divide-stone-800">
              {(nextMeetings ?? []).map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                  <span className="w-20 shrink-0 tabular-nums text-stone-500">{formatDateRange(m.meeting_date, null)}</span>
                  <Link href={`/meetings/${m.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{m.title}</Link>
                  <span className="text-xs text-stone-500">{m.start_time ? `${hhmm(m.start_time)} · ` : ""}{relativeDays(today, m.meeting_date)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className={`grid gap-6 ${isAdmin ? "lg:grid-cols-3" : ""}`}>
        {isAdmin && (
          <section className="rounded-2xl border border-stone-200 bg-white p-5 lg:col-span-2 dark:border-stone-800 dark:bg-stone-900">
            <h2 className="mb-1 font-semibold">Recent updates</h2>
            <p className="mb-4 text-xs text-stone-500">Only admins can see this.</p>
            <ActivityFeed initial={(activity ?? []) as ActivityEntry[]} />
          </section>
        )}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <h2 className="mb-4 font-semibold">Workspace</h2>
          <ul className="space-y-1">
            {NAV_ITEMS.filter((i) => i.href !== "/").map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-stone-100 dark:hover:bg-stone-800"
                  >
                    <Icon className="size-4 text-amber-600" />
                    <span className="flex-1">{item.label}</span>
                    {item.phase && <span className="text-xs text-stone-500 dark:text-stone-400">Phase {item.phase}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
