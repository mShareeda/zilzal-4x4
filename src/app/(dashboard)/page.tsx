import Link from "next/link";
import { CalendarDays, MapPin, Users } from "lucide-react";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActivityEntry, EventSettings } from "@/lib/types";
import { Countdown } from "@/components/countdown";
import { ActivityFeed } from "@/components/activity-feed";
import { NAV_ITEMS } from "@/components/nav-items";

export const metadata = { title: "Overview · Zilzal Off Road" };

export default async function OverviewPage() {
  const member = await requireMember();
  const supabase = await createClient();
  const [{ data: settings }, { count: teamCount }, { data: activity }] = await Promise.all([
    supabase.from("event_settings").select("*").eq("id", 1).maybeSingle<EventSettings>(),
    supabase.from("members").select("id", { count: "exact", head: true }),
    supabase.from("activity_log").select("*").order("created_at", { ascending: false }).limit(15),
  ]);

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

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-stone-200 bg-white p-5 lg:col-span-2 dark:border-stone-800 dark:bg-stone-900">
          <h2 className="mb-4 font-semibold">Recent updates</h2>
          <ActivityFeed initial={(activity ?? []) as ActivityEntry[]} />
        </section>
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
                    {item.phase && <span className="text-xs text-stone-400">Phase {item.phase}</span>}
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
