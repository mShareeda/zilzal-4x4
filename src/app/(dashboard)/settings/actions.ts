"use server";

import { revalidatePath } from "next/cache";
import { actionError } from "@/lib/action-error";
import { requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { createClient } from "@/lib/supabase/server";

export type SettingsState = { ok?: boolean; error?: string };

export async function saveSettings(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  try {
    const admin = await requireAdmin();
    const event_name = String(formData.get("event_name") ?? "").trim();
    const dateStr = String(formData.get("event_date") ?? "").trim();
    const offset = Number(formData.get("tz_offset") ?? 0); // browser's getTimezoneOffset(), in minutes
    const location = String(formData.get("location") ?? "").trim() || null;
    if (!event_name) return { error: "Event name is required." };

    let event_date: string | null = null;
    if (dateStr) {
      // datetime-local has no zone: interpret it in the admin's browser timezone.
      const asUtc = new Date(`${dateStr}:00Z`).getTime();
      if (Number.isNaN(asUtc)) return { error: "Invalid date." };
      event_date = new Date(asUtc + offset * 60_000).toISOString();
    }

    const supabase = await createClient();
    const { error } = await supabase
      .from("event_settings")
      .update({ event_name, event_date, location, updated_at: new Date().toISOString(), updated_by: admin.id })
      .eq("id", 1);
    if (error) return { error: error.message };

    await logActivity(admin, { action: "updated", entity_type: "settings", summary: "updated the event details" });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}
