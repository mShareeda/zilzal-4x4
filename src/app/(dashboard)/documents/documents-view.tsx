"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle, CheckCircle2, ChevronRight, Download, ExternalLink, File as FileIcon, FileArchive, FileAudio, FileImage, FileSpreadsheet,
  FileText, FileVideo, Folder, FolderPlus, Loader2, MoreHorizontal, Pencil, Presentation, Search, Trash2, Upload, X,
} from "lucide-react";
import { ghostBtn, inputCls, primaryBtn } from "@/components/ui";
import type { DriveFile, PathStep } from "@/lib/drive/api";
import { CHUNK_BYTES, MAX_UPLOAD_BYTES, canPreview, fileKind, formatBytes, isFolderMime, type FileKind } from "@/lib/drive/shared";
import { createFolderAction, disconnectDrive, renameAction, startUpload, trashAction } from "./actions";
import { ConnectForm } from "./panels";

type Props = {
  path: PathStep[];
  files: DriveFile[];
  truncated: boolean;
  rootId: string;
  canEdit: boolean;
  isAdmin: boolean;
  connection: { email: string; rootName: string; connectedAt: string };
  redirectUri: string;
};

type Upload = { id: number; name: string; size: number; sent: number; status: "uploading" | "done" | "error"; error?: string };
type Dialog = { type: "folder" } | { type: "rename"; file: DriveFile } | { type: "delete"; file: DriveFile } | null;

const ICONS: Record<FileKind, { icon: typeof FileIcon; color: string }> = {
  folder: { icon: Folder, color: "text-amber-500" },
  image: { icon: FileImage, color: "text-emerald-600" },
  pdf: { icon: FileText, color: "text-red-600" },
  doc: { icon: FileText, color: "text-sky-600" },
  sheet: { icon: FileSpreadsheet, color: "text-green-600" },
  slides: { icon: Presentation, color: "text-orange-600" },
  video: { icon: FileVideo, color: "text-violet-600" },
  audio: { icon: FileAudio, color: "text-pink-600" },
  archive: { icon: FileArchive, color: "text-stone-500" },
  file: { icon: FileIcon, color: "text-stone-500" },
};

const fileUrl = (id: string, download = false) => `/api/drive/files/${id}${download ? "?download=1" : ""}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function DocumentsView({ path, files, truncated, rootId, canEdit, isAdmin, connection, redirectUri }: Props) {
  const router = useRouter();
  const currentId = path[path.length - 1].id;
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [preview, setPreview] = useState<DriveFile | null>(null);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [menu, setMenu] = useState<string | null>(null);
  const [showConnection, setShowConnection] = useState(false);
  const [, start] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const nextUpload = useRef(1);

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? files.filter((f) => f.name.toLowerCase().includes(needle)) : files;
  }, [files, query]);

  const busy = uploads.some((u) => u.status === "uploading");
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  const go = (id: string) => router.push(id === rootId ? "/documents" : `/documents?folder=${id}`);

  function open(file: DriveFile) {
    if (isFolderMime(file.mimeType)) return go(file.id);
    if (canPreview(file.mimeType)) return setPreview(file);
    window.location.href = fileUrl(file.id, true);
  }

  // ---- uploading -------------------------------------------------------------------------
  async function sendFile(file: File, parentId: string, id: number) {
    const patch = (p: Partial<Upload>) => setUploads((prev) => prev.map((u) => (u.id === id ? { ...u, ...p } : u)));
    const begun = await startUpload(parentId, file.name, file.size, file.type);
    if (begun.error || !begun.sessionUrl) throw new Error(begun.error ?? "Couldn't start the upload.");

    let offset = 0;
    for (;;) {
      const end = Math.min(offset + CHUNK_BYTES, file.size);
      let data: { done?: boolean; next?: number; error?: string } | null = null;
      for (let attempt = 1; attempt <= 3 && !data; attempt++) {
        try {
          const res = await fetch("/api/drive/upload", {
            method: "POST",
            headers: { "x-upload-session": encodeURIComponent(begun.sessionUrl), "x-upload-start": String(offset), "x-upload-total": String(file.size) },
            body: file.slice(offset, end),
          });
          if (res.status === 401) window.location.href = "/login";
          const body = await res.json().catch(() => ({ error: "Unexpected reply from the server." }));
          if (res.ok) data = body;
          else if (res.status < 500 || attempt === 3) throw new Error(body.error ?? "Upload failed.");
        } catch (e) {
          if (attempt === 3 || (e instanceof Error && e.message !== "Failed to fetch" && !/network/i.test(e.message))) throw e;
        }
        if (!data) await sleep(800 * attempt);
      }
      if (data?.done) return patch({ sent: file.size, status: "done" });
      offset = data?.next ?? end;
      patch({ sent: offset });
    }
  }

  async function uploadFiles(list: FileList | File[]) {
    const picked = Array.from(list);
    if (!canEdit || picked.length === 0) return;
    const parentId = currentId;
    for (const file of picked) {
      const id = nextUpload.current++;
      if (file.size > MAX_UPLOAD_BYTES) {
        setUploads((prev) => [...prev, { id, name: file.name, size: file.size, sent: 0, status: "error", error: `Too big (limit ${MAX_UPLOAD_BYTES / 1024 / 1024} MB)` }]);
        continue;
      }
      setUploads((prev) => [...prev, { id, name: file.name, size: file.size, sent: 0, status: "uploading" }]);
      try {
        await sendFile(file, parentId, id);
      } catch (e) {
        setUploads((prev) => prev.map((u) => (u.id === id ? { ...u, status: "error", error: e instanceof Error ? e.message : "Upload failed." } : u)));
      }
    }
    router.refresh();
  }

  // ---- other actions ----------------------------------------------------------------------
  function run(fn: () => Promise<{ error?: string }>, after?: () => void) {
    start(async () => {
      const res = await fn();
      if (res.error) return setNotice(res.error);
      after?.();
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {notice && (
        <p className="flex items-start justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200" role="status">
          {notice}
          <button onClick={() => setNotice(undefined)} aria-label="Dismiss"><X className="size-4" /></button>
        </p>
      )}

      <nav aria-label="Folder path" className="flex flex-wrap items-center gap-1 text-sm">
        {path.map((step, i) => (
          <span key={step.id} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="size-4 text-stone-500 dark:text-stone-400" />}
            {i === path.length - 1 ? (
              <span className="font-semibold">{step.name}</span>
            ) : (
              <Link href={step.id === rootId ? "/documents" : `/documents?folder=${step.id}`} className="text-stone-500 hover:text-stone-900 hover:underline dark:hover:text-white">
                {step.name}
              </Link>
            )}
          </span>
        ))}
      </nav>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-500 dark:text-stone-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search in this folder…" className={`${inputCls} pl-9`} />
        </div>
        {canEdit && (
          <>
            <input ref={fileInput} type="file" multiple hidden onChange={(e) => { if (e.target.files) void uploadFiles(e.target.files); e.target.value = ""; }} />
            <button onClick={() => fileInput.current?.click()} className={`${primaryBtn} flex items-center gap-1.5`}>
              <Upload className="size-4" /> Upload
            </button>
            <button onClick={() => setDialog({ type: "folder" })} className={`${ghostBtn} flex items-center gap-1.5`}>
              <FolderPlus className="size-4" /> New folder
            </button>
          </>
        )}
        <a href={`https://drive.google.com/drive/folders/${currentId}`} target="_blank" rel="noopener noreferrer" className={`${ghostBtn} flex items-center gap-1.5`} title="Open this folder in Google Drive">
          <ExternalLink className="size-4" /> Drive
        </a>
      </div>

      <div
        onDragOver={(e) => { if (canEdit && e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDragging(true); } }}
        onDragLeave={(e) => { if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
        onDrop={(e) => { if (!canEdit) return; e.preventDefault(); setDragging(false); void uploadFiles(e.dataTransfer.files); }}
        className={`relative overflow-hidden rounded-2xl border bg-white dark:bg-stone-900 ${dragging ? "border-amber-500 ring-2 ring-amber-500/40" : "border-stone-200 dark:border-stone-800"}`}
      >
        {dragging && <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-amber-50/90 text-sm font-medium text-amber-800 dark:bg-stone-900/90 dark:text-amber-200">Drop files to upload to “{path[path.length - 1].name}”</div>}
        <ul className="divide-y divide-stone-200 dark:divide-stone-800">
          {shown.length === 0 && (
            <li className="p-10 text-center text-sm text-stone-500">
              {files.length === 0 ? (canEdit ? "This folder is empty. Upload files, or drag them here." : "This folder is empty.") : "No files match your search."}
            </li>
          )}
          {shown.map((f) => {
            const kind = fileKind(f.mimeType);
            const { icon: Icon, color } = ICONS[kind];
            const folder = kind === "folder";
            return (
              <li key={f.id} className="group relative flex items-center gap-3 px-3 py-2.5 hover:bg-stone-50 sm:px-4 dark:hover:bg-stone-800/50">
                <Icon className={`size-5 shrink-0 ${color}`} />
                <button onClick={() => open(f)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate font-medium">{f.name}</span>
                  <span className="block truncate text-xs text-stone-500 sm:hidden">
                    {[formatBytes(f.size), f.modifiedTime && new Date(f.modifiedTime).toLocaleDateString("en-GB", { day: "numeric", month: "short" })].filter(Boolean).join(" · ")}
                  </span>
                </button>
                <span className="hidden w-20 shrink-0 text-right text-sm tabular-nums text-stone-500 sm:block">{folder ? "" : formatBytes(f.size)}</span>
                <span className="hidden w-28 shrink-0 text-right text-sm text-stone-500 sm:block" suppressHydrationWarning>
                  {f.modifiedTime ? new Date(f.modifiedTime).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : ""}
                </span>
                <div className="relative">
                  <button onClick={() => setMenu(menu === f.id ? null : f.id)} className="rounded-lg p-1.5 text-stone-500 dark:text-stone-400 hover:bg-stone-200 hover:text-stone-900 dark:hover:bg-stone-700 dark:hover:text-white" aria-label={`Options for ${f.name}`}>
                    <MoreHorizontal className="size-4" />
                  </button>
                  {menu === f.id && (
                    <>
                      <div className="fixed inset-0 z-30" onClick={() => setMenu(null)} />
                      <div className="absolute right-0 top-9 z-40 w-44 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-lg dark:border-stone-700 dark:bg-stone-900" onClick={() => setMenu(null)}>
                        {!folder && (
                          <a href={fileUrl(f.id, true)} className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-stone-100 dark:hover:bg-stone-800">
                            <Download className="size-4" /> Download
                          </a>
                        )}
                        {canEdit && (
                          <>
                            <button className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-stone-100 dark:hover:bg-stone-800" onClick={() => setDialog({ type: "rename", file: f })}>
                              <Pencil className="size-4" /> Rename
                            </button>
                            <button className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-stone-100 dark:hover:bg-stone-800" onClick={() => setDialog({ type: "delete", file: f })}>
                              <Trash2 className="size-4" /> Delete
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      {truncated && <p className="text-xs text-stone-500">This folder has a lot of items, so only the first {files.length} are shown. Use Drive to see the rest.</p>}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
        <span>Connected to Google Drive as {connection.email}</span>
        {isAdmin && (
          <button onClick={() => setShowConnection((v) => !v)} className="underline-offset-2 hover:underline">
            {showConnection ? "Hide connection settings" : "Connection settings"}
          </button>
        )}
      </div>
      {isAdmin && showConnection && (
        <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <p className="text-sm">
            Shared folder: <strong>{connection.rootName}</strong> · connected by {connection.email} on{" "}
            <span suppressHydrationWarning>{new Date(connection.connectedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</span>
          </p>
          <ConnectForm redirectUri={redirectUri} label="Switch folder or reconnect" />
          <button
            onClick={() => confirm("Disconnect Google Drive? Your files stay in Google Drive. The dashboard just stops showing them until you reconnect.") && run(disconnectDrive)}
            className="rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
          >
            Disconnect Google Drive
          </button>
        </section>
      )}

      {uploads.length > 0 && (
        <aside className="fixed inset-x-4 bottom-4 z-40 ml-auto w-auto max-w-sm rounded-2xl border border-stone-200 bg-white p-3 shadow-xl sm:inset-x-auto sm:right-6 dark:border-stone-700 dark:bg-stone-900" aria-label="Uploads">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-sm font-semibold">{busy ? "Uploading…" : "Uploads"}</span>
            {!busy && <button onClick={() => setUploads([])} className="text-xs text-stone-500 hover:underline">Clear</button>}
          </div>
          <ul className="max-h-60 space-y-2 overflow-y-auto">
            {uploads.map((u) => (
              <li key={u.id} className="space-y-1 px-1">
                <div className="flex items-center gap-2 text-sm">
                  {u.status === "uploading" ? <Loader2 className="size-4 shrink-0 animate-spin text-amber-500" /> : u.status === "done" ? <CheckCircle2 className="size-4 shrink-0 text-emerald-600" /> : <AlertTriangle className="size-4 shrink-0 text-red-600" />}
                  <span className="min-w-0 flex-1 truncate">{u.name}</span>
                  <span className="text-xs tabular-nums text-stone-500">{u.status === "uploading" ? `${u.size ? Math.round((u.sent / u.size) * 100) : 0}%` : ""}</span>
                </div>
                {u.status === "uploading" && <div className="h-1 overflow-hidden rounded bg-stone-200 dark:bg-stone-700"><div className="h-full bg-amber-500 transition-all" style={{ width: `${u.size ? (u.sent / u.size) * 100 : 5}%` }} /></div>}
                {u.error && <p className="text-xs text-red-600">{u.error}</p>}
              </li>
            ))}
          </ul>
        </aside>
      )}

      {dialog?.type === "folder" && (
        <NameDialog title="New folder" label="Folder name" confirm="Create" initial="" onClose={() => setDialog(null)} onSubmit={(name) => createFolderAction(currentId, name)} onDone={() => router.refresh()} />
      )}
      {dialog?.type === "rename" && (
        <NameDialog title="Rename" label="New name" confirm="Rename" initial={dialog.file.name} onClose={() => setDialog(null)} onSubmit={(name) => renameAction(dialog.file.id, name)} onDone={() => router.refresh()} />
      )}
      {dialog?.type === "delete" && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && setDialog(null)}>
          <div className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-5 shadow-2xl dark:bg-stone-900">
            <h2 className="text-lg font-semibold">Delete “{dialog.file.name}”?</h2>
            <p className="text-sm text-stone-600 dark:text-stone-300">
              {isFolderMime(dialog.file.mimeType) ? "The folder and everything inside it will be moved to the Google Drive trash." : "It will be moved to the Google Drive trash."} The Drive owner can restore it from there for 30 days.
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setDialog(null)} className={ghostBtn}>Cancel</button>
              <button onClick={() => { const f = dialog.file; setDialog(null); run(() => trashAction(f.id)); }} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500">Delete</button>
            </div>
          </div>
        </div>
      )}

      {preview && <PreviewModal file={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}

function NameDialog({ title, label, confirm, initial, onClose, onSubmit, onDone }: { title: string; label: string; confirm: string; initial: string; onClose: () => void; onSubmit: (name: string) => Promise<{ error?: string }>; onDone: () => void }) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setError(undefined);
          start(async () => {
            const res = await onSubmit(name);
            if (res.error) return setError(res.error);
            onDone();
            onClose();
          });
        }}
        className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-5 shadow-2xl dark:bg-stone-900"
      >
        <h2 className="text-lg font-semibold">{title}</h2>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">{label}</span>
          <input autoFocus required maxLength={200} value={name} onChange={(e) => setName(e.target.value)} onFocus={(e) => e.target.select()} className={inputCls} />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={ghostBtn}>Cancel</button>
          <button disabled={pending || !name.trim()} className={primaryBtn}>{pending ? "Working…" : confirm}</button>
        </div>
      </form>
    </div>
  );
}

function PreviewModal({ file, onClose }: { file: DriveFile; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const src = fileUrl(file.id);
  const kind = fileKind(file.mimeType);
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/80 p-3 sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="mb-3 flex items-center gap-3 text-white">
        <span className="min-w-0 flex-1 truncate font-medium">{file.name}</span>
        <a href={fileUrl(file.id, true)} className="flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-sm hover:bg-white/20"><Download className="size-4" /> Download</a>
        <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-white/10" aria-label="Close preview"><X className="size-5" /></button>
      </div>
      <div className="grid min-h-0 flex-1 place-items-center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        {kind === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={file.name} className="max-h-full max-w-full rounded-lg object-contain" />
        ) : kind === "video" ? (
          <video src={src} controls className="max-h-full max-w-full rounded-lg" />
        ) : kind === "audio" ? (
          <audio src={src} controls />
        ) : (
          <iframe src={src} title={file.name} className="h-full w-full rounded-lg bg-white" />
        )}
      </div>
    </div>
  );
}
