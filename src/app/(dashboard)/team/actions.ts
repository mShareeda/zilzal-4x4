"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { createClient } from "@/lib/supabase/server";
import { ROLE_LABELS, type Role } from "@/lib/types";

export type ActionState = { ok?: boolean; error?: string; message?: string };

const ROLES: Role[] = ["admin", "editor", "viewer"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function friendly(error: { message: string; code?: string }) {
  if (error.code === "23505") return "That email is already on the team.";
  if (error.message.includes("at least one admin")) return "The team must keep at least one admin.";
  return error.message;
}

export async function inviteMember(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const admin = await requireAdmin();
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const role = String(formData.get("role") ?? "editor") as Role;
    if (!EMAIL_RE.test(email)) return { error: "Enter a valid email address." };
    if (!ROLES.includes(role)) return { error: "Pick a role." };

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("members")
      .insert({ email, role, invited_by: admin.id })
      .select("id")
      .single();
    if (error) return { error: friendly(error) };

    await logActivity(admin, { action: "created", entity_type: "member", entity_id: data.id, summary: `added ${email} to the team as ${ROLE_LABELS[role]}` });
    revalidatePath("/team");
    return { ok: true, message: `${email} can now sign in with Google.` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function changeRole(memberId: string, role: Role): Promise<ActionState> {
  try {
    const admin = await requireAdmin();
    if (!ROLES.includes(role)) return { error: "Invalid role." };
    const supabase = await createClient();
    const { data, error } = await supabase.from("members").update({ role }).eq("id", memberId).select("email, full_name").single();
    if (error) return { error: friendly(error) };
    await logActivity(admin, { action: "updated", entity_type: "member", entity_id: memberId, summary: `changed ${data.full_name ?? data.email}'s role to ${ROLE_LABELS[role]}` });
    revalidatePath("/team");
    return { ok: true };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function removeMember(memberId: string): Promise<ActionState> {
  try {
    const admin = await requireAdmin();
    if (memberId === admin.id) return { error: "You can't remove yourself. Ask another admin." };
    const supabase = await createClient();
    const { data, error } = await supabase.from("members").delete().eq("id", memberId).select("email, full_name").single();
    if (error) return { error: friendly(error) };
    await logActivity(admin, { action: "deleted", entity_type: "member", entity_id: memberId, summary: `removed ${data.full_name ?? data.email} from the team` });
    revalidatePath("/team");
    return { ok: true };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
