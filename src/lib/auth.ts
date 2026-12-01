import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { Member } from "./types";

/** Signed-in team member for the current request, or a redirect to login / not-authorized. */
export const requireMember = cache(async (): Promise<Member> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: member } = await supabase.rpc("current_member").maybeSingle<Member>();
  if (!member?.id) redirect("/not-authorized");
  return member;
});

export async function requireAdmin(): Promise<Member> {
  const member = await requireMember();
  if (member.role !== "admin") throw new Error("Only admins can do this.");
  return member;
}

export async function requireEditor(): Promise<Member> {
  const member = await requireMember();
  if (member.role === "viewer") throw new Error("Viewers have read-only access.");
  return member;
}
