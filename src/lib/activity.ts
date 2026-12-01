import { createClient } from "./supabase/server";
import type { Member } from "./types";

export async function logActivity(
  actor: Member,
  entry: { action: string; entity_type: string; entity_id?: string | null; summary: string },
) {
  const supabase = await createClient();
  await supabase.from("activity_log").insert({
    actor_id: actor.id,
    actor_name: actor.full_name ?? actor.email,
    entity_id: entry.entity_id ?? null,
    action: entry.action,
    entity_type: entry.entity_type,
    summary: entry.summary,
  });
}
