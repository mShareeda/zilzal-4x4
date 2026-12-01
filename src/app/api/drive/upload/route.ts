import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity";
import { getMember } from "@/lib/auth";
import { putChunk } from "@/lib/drive/api";
import { CHUNK_BYTES, MAX_UPLOAD_BYTES } from "@/lib/drive/config";
import { DriveError } from "@/lib/drive/errors";
import { jsonError } from "@/lib/drive/http";

// Relays one chunk of an upload to Google. The browser sends files in small pieces,
// so uploads are not limited by the server's request-size cap.
export async function POST(request: Request) {
  try {
    const me = await getMember();
    if (!me) return NextResponse.json({ error: "Please sign in again.", code: "expired" }, { status: 401 });
    if (me.role === "viewer") return NextResponse.json({ error: "Viewers have read-only access.", code: "forbidden" }, { status: 403 });

    const session = decodeURIComponent(request.headers.get("x-upload-session") ?? "");
    const start = Number(request.headers.get("x-upload-start"));
    const total = Number(request.headers.get("x-upload-total"));
    if (!session || !Number.isInteger(start) || start < 0 || !Number.isInteger(total) || total < 0 || total > MAX_UPLOAD_BYTES) {
      throw new DriveError("bad_request", "Invalid upload request.");
    }

    const chunk = new Uint8Array(await request.arrayBuffer());
    if (chunk.byteLength > CHUNK_BYTES || start + chunk.byteLength > total) throw new DriveError("bad_request", "Invalid upload chunk.");

    const result = await putChunk(session, chunk, start, total);
    if (!result.done) return NextResponse.json({ done: false, next: result.next });

    await logActivity(me, { action: "created", entity_type: "document", entity_id: result.file.id, summary: `uploaded the file “${result.file.name}”` });
    return NextResponse.json({ done: true, file: { id: result.file.id, name: result.file.name } });
  } catch (e) {
    return jsonError(e);
  }
}
