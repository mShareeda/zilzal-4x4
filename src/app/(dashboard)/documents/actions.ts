"use server";

import { revalidatePath } from "next/cache";
import { actionError } from "@/lib/action-error";
import { requireAdmin, requireEditor } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { createFolder, getFile, isFolder, renameFile, resolvePath, revokeToken, startResumableUpload, trashFile } from "@/lib/drive/api";
import { driveConfig } from "@/lib/drive/config";
import { decryptToken } from "@/lib/drive/crypto";
import { DriveError } from "@/lib/drive/errors";
import { forgetCachedToken, getDriveSession, loadConnection } from "@/lib/drive/session";
import { createClient } from "@/lib/supabase/server";

export type DriveActionResult = { ok?: boolean; error?: string; code?: string; sessionUrl?: string };

function fail(e: unknown): DriveActionResult {
  if (e instanceof DriveError) return { error: e.message, code: e.code };
  return actionError(e);
}

export async function createFolderAction(parentId: string, name: string): Promise<DriveActionResult> {
  try {
    const me = await requireEditor();
    const { token, rootId } = await getDriveSession();
    await resolvePath(token, rootId, parentId);
    const folder = await createFolder(token, parentId, name);
    await logActivity(me, { action: "created", entity_type: "document", entity_id: folder.id, summary: `created the folder “${folder.name}”` });
    revalidatePath("/documents");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function renameAction(id: string, name: string): Promise<DriveActionResult> {
  try {
    const me = await requireEditor();
    const { token, rootId } = await getDriveSession();
    if (id === rootId) throw new DriveError("bad_request", "The shared folder itself can't be renamed here.");
    await resolvePath(token, rootId, id);
    const before = await getFile(token, id);
    const file = await renameFile(token, id, name);
    await logActivity(me, { action: "updated", entity_type: "document", entity_id: id, summary: `renamed “${before.name}” to “${file.name}”` });
    revalidatePath("/documents");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Moves to the Google Drive trash, where the owner can still restore it. */
export async function trashAction(id: string): Promise<DriveActionResult> {
  try {
    const me = await requireEditor();
    const { token, rootId } = await getDriveSession();
    if (id === rootId) throw new DriveError("bad_request", "The shared folder itself can't be deleted here.");
    await resolvePath(token, rootId, id);
    const file = await getFile(token, id);
    await trashFile(token, id);
    await logActivity(me, { action: "deleted", entity_type: "document", entity_id: id, summary: `deleted the ${isFolder(file) ? "folder" : "file"} “${file.name}”` });
    revalidatePath("/documents");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Step 1 of an upload: Google opens an upload session inside the chosen folder. */
export async function startUpload(parentId: string, name: string, size: number, mimeType: string): Promise<DriveActionResult> {
  try {
    await requireEditor();
    const { token, rootId } = await getDriveSession();
    await resolvePath(token, rootId, parentId);
    const parent = await getFile(token, parentId);
    if (!isFolder(parent)) throw new DriveError("bad_request", "That isn't a folder.");
    const sessionUrl = await startResumableUpload(token, parentId, name, size, mimeType);
    return { ok: true, sessionUrl };
  } catch (e) {
    return fail(e);
  }
}

export async function refreshListing(): Promise<void> {
  revalidatePath("/documents");
}

/** Admin only: forget the connection and revoke the saved access at Google. */
export async function disconnectDrive(): Promise<DriveActionResult> {
  try {
    const me = await requireAdmin();
    const connection = await loadConnection();
    if (!connection) return { ok: true };
    const supabase = await createClient();
    const { error } = await supabase.from("drive_connection").delete().eq("id", 1);
    if (error) return { error: error.message };
    forgetCachedToken(connection.refresh_token_enc);
    try {
      await revokeToken(decryptToken(connection.refresh_token_enc, driveConfig().clientSecret));
    } catch {
      /* already unreadable or revoked */
    }
    await logActivity(me, { action: "deleted", entity_type: "documents", summary: "disconnected Google Drive" });
    revalidatePath("/documents");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
