import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { Member } from "@/lib/types";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next");
  const next = nextParam?.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";

  if (!code) return NextResponse.redirect(`${origin}/login?error=missing_code`);

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(`${origin}/login?error=exchange_failed`);

  const { data: member } = await supabase.rpc("claim_membership").maybeSingle<Member>();
  if (!member?.id) return NextResponse.redirect(`${origin}/not-authorized`);

  return NextResponse.redirect(`${origin}${next}`);
}
