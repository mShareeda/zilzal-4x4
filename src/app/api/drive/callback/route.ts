import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity";
import { getMember } from "@/lib/auth";
import { accountEmail, exchangeCode, getFile, isFolder } from "@/lib/drive/api";
import { driveConfig, isDriveConfigured } from "@/lib/drive/config";
import { encryptToken } from "@/lib/drive/crypto";
import { DriveError } from "@/lib/drive/errors";
import { appOrigin } from "@/lib/drive/http";
import { forgetCachedToken, loadConnection } from "@/lib/drive/session";
import { createClient } from "@/lib/supabase/server";

const safeEqual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// Step 2 of connecting: Google sends the admin back here with a one-time code.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = appOrigin(request);
  const back = (query: string) => {
    const res = NextResponse.redirect(new URL(`/documents?${query}`, origin));
    res.cookies.delete({ name: "drive_oauth", path: "/api/drive" });
    return res;
  };

  const me = await getMember();
  if (!me) return NextResponse.redirect(new URL("/login", origin));
  if (me.role !== "admin") return back("drive_error=not_admin");
  if (!isDriveConfigured()) return back("drive_error=not_configured");
  if (url.searchParams.get("error")) return back("drive_error=denied");

  // The state cookie proves this callback answers a sign-in this admin started a moment ago.
  const jar = await cookies();
  let saved: { state?: string; folderId?: string } = {};
  try {
    saved = JSON.parse(jar.get("drive_oauth")?.value ?? "{}");
  } catch {
    /* ignore */
  }
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";
  if (!saved.state || !saved.folderId || !code || !safeEqual(saved.state, state)) return back("drive_error=state");

  try {
    const tokens = await exchangeCode(code, `${origin}/api/drive/callback`);
    if (!tokens.access_token) return back("drive_error=failed");
    if (!tokens.refresh_token) return back("drive_error=no_refresh");

    const folder = await getFile(tokens.access_token, saved.folderId).catch((e) => {
      if (e instanceof DriveError && (e.code === "not_found" || e.code === "forbidden")) throw new DriveError("forbidden", "folder_access");
      throw e;
    });
    if (!isFolder(folder)) return back("drive_error=not_folder");
    const email = await accountEmail(tokens.access_token);

    const supabase = await createClient();
    const previous = await loadConnection();
    const { error } = await supabase.from("drive_connection").upsert({
      id: 1,
      root_folder_id: folder.id,
      root_folder_name: folder.name,
      account_email: email || "unknown",
      refresh_token_enc: encryptToken(tokens.refresh_token, driveConfig().clientSecret),
      connected_by: me.id,
      connected_at: new Date().toISOString(),
    });
    if (error) return back("drive_error=failed");
    if (previous) forgetCachedToken(previous.refresh_token_enc);

    await logActivity(me, { action: "updated", entity_type: "documents", summary: `connected Google Drive (folder “${folder.name}”)` });
    return back("drive=connected");
  } catch (e) {
    if (e instanceof DriveError) {
      if (e.message === "folder_access" || e.code === "outside_root") return back("drive_error=folder_access");
      if (e.code === "api_disabled") return back("drive_error=api_disabled");
      if (e.code === "expired") return back("drive_error=expired");
      if (e.code === "not_configured") return back("drive_error=not_configured");
    }
    console.error("Drive connect failed:", e);
    return back("drive_error=failed");
  }
}
