import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Meeting, MeetingAttendee, MeetingItem, TeamMember } from "@/lib/types";
import { MeetingDetail } from "./meeting-detail";

export const metadata = { title: "Meeting · Zilzal Off Road" };

export default async function MeetingPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireMember();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: meeting } = await supabase.from("meetings").select("*").eq("id", id).maybeSingle<Meeting>();
  if (!meeting) notFound();

  const [items, attendees, members, columns] = await Promise.all([
    supabase.from("meeting_items").select("*").eq("meeting_id", id).order("position"),
    supabase.from("meeting_attendees").select("*").eq("meeting_id", id),
    supabase.from("members").select("id, email, full_name, avatar_url").order("created_at"),
    supabase.from("board_columns").select("id, name, is_done").order("position"),
  ]);

  const taskIds = ((items.data ?? []) as MeetingItem[]).map((i) => i.task_id).filter((t): t is string => !!t);
  const tasks = taskIds.length ? (await supabase.from("tasks").select("id, title, column_id").in("id", taskIds)).data ?? [] : [];

  return (
    <MeetingDetail
      initialMeeting={meeting}
      initialItems={(items.data ?? []) as MeetingItem[]}
      initialAttendees={(attendees.data ?? []) as MeetingAttendee[]}
      members={(members.data ?? []) as TeamMember[]}
      linkedTasks={tasks}
      columns={columns.data ?? []}
      canEdit={me.role !== "viewer"}
    />
  );
}
