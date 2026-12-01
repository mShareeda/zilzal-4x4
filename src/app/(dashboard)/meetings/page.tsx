import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import type { Meeting, TeamMember } from "@/lib/types";
import { MeetingsView, type MeetingRow } from "./meetings-view";

export const metadata = { title: "Meetings · Zilzal Off Road" };

export default async function MeetingsPage() {
  const me = await requireMember();
  const supabase = await createClient();
  const [meetings, members] = await Promise.all([
    supabase.from("meetings").select("*, meeting_attendees(member_id), meeting_items(kind, is_done)").order("meeting_date", { ascending: false }).order("start_time", { ascending: false }),
    supabase.from("members").select("id, email, full_name, avatar_url").order("created_at"),
  ]);

  return (
    <>
      <PageHeader title="Meetings" description="Agendas, minutes, decisions and action items." />
      <MeetingsView meetings={(meetings.data ?? []) as (Meeting & MeetingRow)[]} members={(members.data ?? []) as TeamMember[]} canEdit={me.role !== "viewer"} />
    </>
  );
}
