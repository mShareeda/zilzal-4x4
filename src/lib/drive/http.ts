import { NextResponse } from "next/server";
import { DriveError } from "./errors";

/** The public address of the app (Google must have `<this>/api/drive/callback` on its redirect list). */
export function appOrigin(request: Request): string {
  const configured = process.env.APP_URL?.trim().replace(/\/+$/, "");
  return configured || new URL(request.url).origin;
}

export function jsonError(e: unknown) {
  if (e instanceof DriveError) return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
  console.error("Drive route error:", e);
  return NextResponse.json({ error: "Something went wrong. Please try again.", code: "failed" }, { status: 500 });
}

/** Short, fixed codes shown on the Documents page after a failed connect (never reflects raw text). */
export const CONNECT_ERRORS: Record<string, string> = {
  not_admin: "Only admins can connect Google Drive.",
  not_configured: "Google Drive isn't set up on the server yet. See the steps below.",
  no_folder: "Paste the link to the Google Drive folder first.",
  denied: "Google sign-in was cancelled, so nothing was connected.",
  state: "That sign-in attempt expired. Please try connecting again.",
  no_refresh: "Google didn't give lasting access. Remove “Zilzal Off Road” from your Google account's third-party access list, then connect again.",
  folder_access: "That Google account can't open that folder. Sign in with the account that owns it, and check the link.",
  not_folder: "That link isn't a folder. Open the folder in Google Drive and copy its link.",
  api_disabled: "The Google Drive API isn't enabled in your Google Cloud project yet. Enable it, then connect again.",
  expired: "Google rejected the sign-in. Please try connecting again.",
  failed: "Couldn't finish connecting to Google Drive. Please try again.",
};
