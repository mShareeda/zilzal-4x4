import { NextResponse } from "next/server";
import { getMember } from "@/lib/auth";
import { getFile, isInlineSafe, openDownload, resolvePath } from "@/lib/drive/api";
import { DriveError } from "@/lib/drive/errors";
import { jsonError } from "@/lib/drive/http";
import { getDriveSession } from "@/lib/drive/session";

// Streams a file from the shared Drive folder to a signed-in team member.
// ?download=1 forces a download; otherwise safe types (images, PDFs, text) open in the browser.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const me = await getMember();
    if (!me) return NextResponse.json({ error: "Please sign in again.", code: "expired" }, { status: 401 });

    const { id } = await params;
    if (!/^[A-Za-z0-9_-]{10,}$/.test(id)) throw new DriveError("bad_request", "Invalid file.");
    const { token, rootId } = await getDriveSession();
    await resolvePath(token, rootId, id); // must be inside the shared folder
    const file = await getFile(token, id);
    const { response, filename, mimeType } = await openDownload(token, file);

    const forceDownload = new URL(request.url).searchParams.get("download") === "1";
    const inline = !forceDownload && isInlineSafe(mimeType);
    const asciiName = filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
    const headers = new Headers({
      "Content-Type": inline && mimeType === "text/plain" ? "text/plain; charset=utf-8" : inline ? mimeType : "application/octet-stream",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    });
    const length = response.headers.get("content-length");
    if (length) headers.set("Content-Length", length);
    return new Response(response.body, { status: 200, headers });
  } catch (e) {
    return jsonError(e);
  }
}
