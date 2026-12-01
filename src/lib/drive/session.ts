import { createClient } from "../supabase/server";
import { refreshAccessToken } from "./api";
import { isDriveConfigured, driveConfig } from "./config";
import { decryptToken } from "./crypto";
import { DriveError } from "./errors";

export type DriveConnection = {
  id: number;
  root_folder_id: string;
  root_folder_name: string;
  account_email: string;
  refresh_token_enc: string;
  connected_by: string | null;
  connected_at: string;
};

export async function loadConnection(): Promise<DriveConnection | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("drive_connection").select("*").eq("id", 1).maybeSingle<DriveConnection>();
  return data ?? null;
}

// Access tokens last about an hour; keep them in memory so most requests skip the refresh round-trip.
const cache = new Map<string, { token: string; expiresAt: number }>();

export type DriveSession = { token: string; rootId: string; rootName: string; email: string; connectedAt: string };

/** An access token for the shared folder's owner, plus which folder is shared. */
export async function getDriveSession(): Promise<DriveSession> {
  if (!isDriveConfigured()) throw new DriveError("not_configured", "Google Drive isn't set up on the server yet.");
  const connection = await loadConnection();
  if (!connection) throw new DriveError("not_connected", "Google Drive isn't connected yet.");

  let refreshToken: string;
  try {
    refreshToken = decryptToken(connection.refresh_token_enc, driveConfig().clientSecret);
  } catch {
    throw new DriveError("expired", "The saved Google Drive connection can't be read any more. An admin needs to reconnect it.");
  }

  const hit = cache.get(connection.refresh_token_enc);
  let token = hit && hit.expiresAt - Date.now() > 60_000 ? hit.token : null;
  if (!token) {
    try {
      const fresh = await refreshAccessToken(refreshToken);
      cache.set(connection.refresh_token_enc, fresh);
      token = fresh.token;
    } catch (e) {
      cache.delete(connection.refresh_token_enc);
      throw e;
    }
  }
  return { token, rootId: connection.root_folder_id, rootName: connection.root_folder_name, email: connection.account_email, connectedAt: connection.connected_at };
}

export function forgetCachedToken(ciphertext: string) {
  cache.delete(ciphertext);
}
