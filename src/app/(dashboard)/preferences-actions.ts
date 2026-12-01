"use server";

import { actionError } from "@/lib/action-error";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isThemePref } from "@/lib/theme";

/** Saves the signed-in person's own colour theme (every role may change their own). */
export async function saveThemePreference(theme: string): Promise<{ ok?: boolean; error?: string }> {
  try {
    const me = await requireMember();
    if (!isThemePref(theme)) return { error: "Unknown theme." };
    const supabase = await createClient();
    const { error } = await supabase.from("member_preferences").upsert({ member_id: me.id, theme }, { onConflict: "member_id" });
    return error ? { error: error.message } : { ok: true };
  } catch (e) {
    return actionError(e);
  }
}
