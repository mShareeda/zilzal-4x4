// Thin wrappers over the Google Drive v3 REST API. Every function takes an access token
// explicitly, so this file has no dependency on Next.js or Supabase and is easy to test.
import { driveConfig } from "./config";
import { CHUNK_BYTES, FOLDER_MIME, MAX_UPLOAD_BYTES, isFolderMime, isGoogleNative as isNative, isInlineSafe as inlineSafe, canPreview as previewable } from "./shared";
import { DriveError } from "./errors";

export type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  createdTime?: string;
  parents?: string[];
  webViewLink?: string;
  lastModifyingUser?: { displayName?: string };
};

export type PathStep = { id: string; name: string };

const LIST_FIELDS = "id,name,mimeType,size,modifiedTime,createdTime,parents,webViewLink,lastModifyingUser(displayName)";

export const isFolder = (f: Pick<DriveFile, "mimeType">) => isFolderMime(f.mimeType);
export const isGoogleNative = isNative;

async function describeFailure(res: Response): Promise<DriveError> {
  let reason = "";
  let message = "";
  try {
    const body = await res.json();
    reason = body?.error?.errors?.[0]?.reason ?? body?.error?.status ?? "";
    message = body?.error?.message ?? "";
  } catch {
    /* not JSON */
  }
  if (res.status === 401) return new DriveError("expired", "The Google Drive connection has expired. An admin needs to reconnect it.");
  if (res.status === 404) return new DriveError("not_found", "That file or folder doesn't exist any more.");
  if (res.status === 429 || /rateLimit|userRateLimit/i.test(reason)) return new DriveError("rate_limited", "Google Drive is busy. Please try again in a moment.");
  if (res.status === 403 && /accessNotConfigured|SERVICE_DISABLED/i.test(`${reason} ${message}`))
    return new DriveError("api_disabled", "The Google Drive API isn't enabled for this project. An admin needs to enable it in Google Cloud.");
  if (res.status === 403 && /storageQuotaExceeded/i.test(reason)) return new DriveError("forbidden", "The Google Drive owner's storage is full.");
  if (res.status === 403) return new DriveError("forbidden", "Google Drive refused this action.");
  if (res.status >= 400 && res.status < 500) return new DriveError("bad_request", message || "Google Drive didn't accept that request.");
  return new DriveError("failed", "Google Drive had a problem. Please try again.");
}

async function call(token: string, url: string, init: RequestInit = {}): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` }, cache: "no-store" });
  } catch {
    throw new DriveError("failed", "Couldn't reach Google Drive. Please try again.");
  }
  if (!res.ok) throw await describeFailure(res);
  return res;
}

const json = <T>(res: Response) => res.json() as Promise<T>;
const api = (path: string) => `${driveConfig().apiBase}${path}`;
const escapeQuery = (s: string) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

// ---- reading ----------------------------------------------------------------------

export async function getFile(token: string, id: string): Promise<DriveFile> {
  const res = await call(token, api(`/files/${encodeURIComponent(id)}?fields=${encodeURIComponent(LIST_FIELDS)}`));
  const file = await json<DriveFile>(res);
  if ((file as { trashed?: boolean }).trashed) throw new DriveError("not_found", "That file is in the Drive trash.");
  return file;
}

/** Everything directly inside a folder (folders first, then by name). Follows pages up to `limit` items. */
export async function listFolder(token: string, folderId: string, limit = 1000): Promise<{ files: DriveFile[]; truncated: boolean }> {
  const files: DriveFile[] = [];
  let pageToken: string | undefined;
  do {
    const params = new URLSearchParams({
      q: `'${escapeQuery(folderId)}' in parents and trashed = false`,
      fields: `nextPageToken,files(${LIST_FIELDS})`,
      orderBy: "folder,name_natural",
      pageSize: "200",
    });
    if (pageToken) params.set("pageToken", pageToken);
    const data = await json<{ files?: DriveFile[]; nextPageToken?: string }>(await call(token, api(`/files?${params}`)));
    files.push(...(data.files ?? []));
    pageToken = data.nextPageToken;
  } while (pageToken && files.length < limit);
  return { files: files.slice(0, limit), truncated: Boolean(pageToken) || files.length > limit };
}

/**
 * The chain of folders from the shared root down to `id` (root first, `id` last).
 * Throws `outside_root` if `id` is not inside the root folder, so nothing else in the
 * Drive owner's account can ever be reached through the dashboard.
 */
export async function resolvePath(token: string, rootId: string, id: string): Promise<PathStep[]> {
  const chain: PathStep[] = [];
  let current: string | undefined = id;
  for (let depth = 0; depth < 30 && current; depth++) {
    let res: Response;
    try {
      res = await call(token, api(`/files/${encodeURIComponent(current)}?fields=id,name,parents,trashed`));
    } catch (e) {
      // A parent we can't see means we've walked out of the shared folder.
      if (depth > 0 && e instanceof DriveError && (e.code === "not_found" || e.code === "forbidden")) {
        throw new DriveError("outside_root", "That file isn't in the team's Drive folder.");
      }
      throw e;
    }
    const file = await json<{ id: string; name: string; parents?: string[]; trashed?: boolean }>(res);
    if (file.trashed) throw new DriveError("not_found", "That file is in the Drive trash.");
    chain.unshift({ id: file.id, name: file.name });
    if (file.id === rootId) return chain;
    current = file.parents?.[0];
  }
  throw new DriveError("outside_root", "That file isn't in the team's Drive folder.");
}

// ---- changing ---------------------------------------------------------------------

function cleanName(name: string): string {
  const n = name.replace(/[\u0000-\u001f]/g, "").trim();
  if (!n) throw new DriveError("bad_request", "Give it a name.");
  if (n.length > 200) throw new DriveError("bad_request", "That name is too long (200 characters max).");
  if (/[\\/]/.test(n)) throw new DriveError("bad_request", "Names can't contain slashes.");
  return n;
}

export async function createFolder(token: string, parentId: string, name: string): Promise<DriveFile> {
  const res = await call(token, api(`/files?fields=${encodeURIComponent(LIST_FIELDS)}`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: cleanName(name), mimeType: FOLDER_MIME, parents: [parentId] }),
  });
  return json<DriveFile>(res);
}

export async function renameFile(token: string, id: string, name: string): Promise<DriveFile> {
  const res = await call(token, api(`/files/${encodeURIComponent(id)}?fields=${encodeURIComponent(LIST_FIELDS)}`), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: cleanName(name) }),
  });
  return json<DriveFile>(res);
}

/** Moves to the Drive trash (recoverable for 30 days). Never deletes permanently. */
export async function trashFile(token: string, id: string): Promise<void> {
  await call(token, api(`/files/${encodeURIComponent(id)}?fields=id`), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ trashed: true }),
  });
}

// ---- uploading (resumable, in chunks relayed by our server) -----------------------------

export async function startResumableUpload(token: string, parentId: string, name: string, size: number, mimeType: string): Promise<string> {
  if (!Number.isInteger(size) || size < 0) throw new DriveError("bad_request", "Invalid file size.");
  if (size > MAX_UPLOAD_BYTES) throw new DriveError("bad_request", `Files can be up to ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.`);
  const res = await call(token, `${driveConfig().uploadBase}/files?uploadType=resumable&fields=${encodeURIComponent(LIST_FIELDS)}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Type": mimeType || "application/octet-stream",
      "X-Upload-Content-Length": String(size),
    },
    body: JSON.stringify({ name: cleanName(name), parents: [parentId] }),
  });
  const location = res.headers.get("location");
  if (!location) throw new DriveError("failed", "Google Drive didn't start the upload.");
  return location;
}

export const isUploadSessionUrl = (url: string) => url.startsWith(`${driveConfig().uploadBase}/files?`) && /[?&]upload_id=/.test(url);

export type ChunkResult = { done: false; next: number } | { done: true; file: DriveFile };

/** Sends one chunk to an upload session. `start` is the byte offset; `total` the whole file size. */
export async function putChunk(sessionUrl: string, chunk: Uint8Array, start: number, total: number): Promise<ChunkResult> {
  if (!isUploadSessionUrl(sessionUrl)) throw new DriveError("bad_request", "Invalid upload session.");
  if (chunk.byteLength > CHUNK_BYTES) throw new DriveError("bad_request", "Chunk too large.");
  const end = start + chunk.byteLength - 1;
  let res: Response;
  try {
    res = await fetch(sessionUrl, {
      method: "PUT",
      headers: {
        "Content-Length": String(chunk.byteLength),
        "Content-Range": chunk.byteLength === 0 ? `bytes */${total}` : `bytes ${start}-${end}/${total}`,
      },
      body: chunk as unknown as BodyInit,
      cache: "no-store",
    });
  } catch {
    throw new DriveError("failed", "Lost the connection to Google Drive. Please try again.");
  }
  if (res.status === 308) {
    const range = res.headers.get("range"); // "bytes=0-1234"
    const last = range ? Number(range.split("-")[1]) : -1;
    return { done: false, next: Number.isFinite(last) ? last + 1 : 0 };
  }
  if (!res.ok) throw await describeFailure(res);
  return { done: true, file: await json<DriveFile>(res) };
}

// ---- downloading --------------------------------------------------------------------------

/** The file's bytes. Google Docs / Sheets / Slides have no bytes, so they're exported as PDF. */
export async function openDownload(token: string, file: DriveFile): Promise<{ response: Response; filename: string; mimeType: string }> {
  if (isFolder(file)) throw new DriveError("bad_request", "Folders can't be downloaded.");
  if (isGoogleNative(file.mimeType)) {
    const response = await call(token, api(`/files/${encodeURIComponent(file.id)}/export?mimeType=application%2Fpdf`));
    return { response, filename: /\.pdf$/i.test(file.name) ? file.name : `${file.name}.pdf`, mimeType: "application/pdf" };
  }
  const response = await call(token, api(`/files/${encodeURIComponent(file.id)}?alt=media`));
  return { response, filename: file.name, mimeType: file.mimeType || "application/octet-stream" };
}

export const canPreview = previewable;
export const isInlineSafe = inlineSafe;

// ---- OAuth ------------------------------------------------------------------------------------

type TokenResponse = { access_token?: string; refresh_token?: string; expires_in?: number; error?: string; error_description?: string };

async function tokenRequest(params: Record<string, string>): Promise<TokenResponse> {
  const { tokenUrl, clientId, clientSecret } = driveConfig();
  let res: Response;
  try {
    res = await fetch(tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, ...params }),
      cache: "no-store",
    });
  } catch {
    throw new DriveError("failed", "Couldn't reach Google. Please try again.");
  }
  const body = (await res.json().catch(() => ({}))) as TokenResponse;
  if (!res.ok) {
    if (body.error === "invalid_grant") throw new DriveError("expired", "The Google Drive connection has expired. An admin needs to reconnect it.");
    if (body.error === "invalid_client") throw new DriveError("not_configured", "The Google client ID or secret on the server is wrong.");
    throw new DriveError("failed", "Google didn't accept the sign-in. Please try again.");
  }
  return body;
}

export const exchangeCode = (code: string, redirectUri: string) =>
  tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri });

export async function refreshAccessToken(refreshToken: string): Promise<{ token: string; expiresAt: number }> {
  const body = await tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken });
  if (!body.access_token) throw new DriveError("failed", "Google didn't return an access token.");
  return { token: body.access_token, expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000 };
}

export async function accountEmail(token: string): Promise<string> {
  const res = await call(token, api("/about?fields=user(emailAddress)"));
  return (await json<{ user?: { emailAddress?: string } }>(res)).user?.emailAddress ?? "";
}

export async function revokeToken(token: string): Promise<void> {
  try {
    await fetch(driveConfig().revokeUrl, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token }) });
  } catch {
    /* best effort */
  }
}

/** Accepts a Drive folder link or a bare ID and returns the ID, or null. */
export function parseFolderId(input: string): string | null {
  const s = input.trim();
  const fromUrl = s.match(/\/folders\/([A-Za-z0-9_-]{10,})/) ?? s.match(/[?&]id=([A-Za-z0-9_-]{10,})/);
  if (fromUrl) return fromUrl[1];
  return /^[A-Za-z0-9_-]{10,}$/.test(s) ? s : null;
}
