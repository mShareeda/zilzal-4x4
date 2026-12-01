import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import type { ScheduleItem, TeamMember } from "@/lib/types";
import { ScheduleView } from "./schedule-view";

export const metadata = { title: "Schedule · Zilzal Off Road" };

export default async function SchedulePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const me = await requireMember();
  const { tab } = await searchParams;
  const supabase = await createClient();
  const [items, members, settings] = await Promise.all([
    supabase.from("schedule_items").select("*").order("start_date").order("start_time"),
    supabase.from("members").select("id, email, full_name, avatar_url").order("created_at"),
    supabase.from("event_settings").select("event_date").eq("id", 1).maybeSingle(),
  ]);

  return (
    <>
      <PageHeader title="Schedule" description="The project timeline and the hour-by-hour plan for event day." />
      <ScheduleView
        initialItems={(items.data ?? []) as ScheduleItem[]}
        members={(members.data ?? []) as TeamMember[]}
        eventDate={settings.data?.event_date ?? null}
        canEdit={me.role !== "viewer"}
        initialTab={tab === "day" ? "day" : "timeline"}
      />
    </>
  );
}
