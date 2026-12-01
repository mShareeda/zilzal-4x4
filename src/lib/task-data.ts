import { createClient } from "./supabase/server";
import type { BoardColumn, Task, TeamMember } from "./types";

/** Everything the Tasks and Kanban pages need, loaded on the server. */
export async function loadTaskData() {
  const supabase = await createClient();
  const [columns, tasks, members] = await Promise.all([
    supabase.from("board_columns").select("*").order("position"),
    supabase.from("tasks").select("*").order("position"),
    supabase.from("members").select("id, email, full_name, avatar_url").order("created_at"),
  ]);
  return {
    columns: (columns.data ?? []) as BoardColumn[],
    tasks: (tasks.data ?? []) as Task[],
    members: (members.data ?? []) as TeamMember[],
  };
}
