import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getMember } from "@/lib/auth";
import { parseFolderId } from "@/lib/drive/api";
import { DRIVE_SCOPE, driveConfig, isDriveConfigured } from "@/lib/drive/config";
import { appOrigin } from "@/lib/drive/http";

// Step 1 of connecting: an admin is sent to Google to approve access with their own account.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const back = (code: string) => NextResponse.redirect(new URL(`/documents?drive_error=${code}`, appOrigin(request)));

  const me = await getMember();
  if (!me) return NextResponse.redirect(new URL("/login", appOrigin(request)));
  if (me.role !== "admin") return back("not_admin");
  if (!isDriveConfigured()) return back("not_configured");

  const folderId = parseFolderId(url.searchParams.get("folder") ?? "");
  if (!folderId) return back("no_folder");

  const { authUrl, clientId } = driveConfig();
  const state = randomBytes(24).toString("hex");
  const auth = new URL(authUrl);
  auth.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${appOrigin(request)}/api/drive/callback`,
    response_type: "code",
    scope: DRIVE_SCOPE,
    access_type: "offline", // gives us a refresh token, so the connection lasts
    prompt: "select_account consent", // always ask which Google account, so the wrong one is never picked silently
    state,
  }).toString();

  const res = NextResponse.redirect(auth);
  res.cookies.set("drive_oauth", JSON.stringify({ state, folderId }), {
    httpOnly: true,
    secure: url.protocol === "https:",
    sameSite: "lax",
    path: "/api/drive",
    maxAge: 600,
  });
  return res;
}
