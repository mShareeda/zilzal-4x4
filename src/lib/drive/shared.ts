// Browser-safe helpers and constants (no environment access, no Node imports).
export const FOLDER_MIME = "application/vnd.google-apps.folder";
export const GOOGLE_APPS_PREFIX = "application/vnd.google-apps.";

/** Largest file the dashboard will upload. */
export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;
/** Upload chunk size: a multiple of 256 KiB (Google's rule) and under Vercel's 4.5 MB request limit. */
export const CHUNK_BYTES = 12 * 256 * 1024;

export const isFolderMime = (mime: string) => mime === FOLDER_MIME;
export const isGoogleNative = (mime: string) => mime.startsWith(GOOGLE_APPS_PREFIX) && mime !== FOLDER_MIME;

/** Types that are safe to show inside the page. Everything else is forced to download. */
const INLINE_SAFE = /^(image\/(png|jpe?g|gif|webp|avif)|application\/pdf|text\/plain|video\/(mp4|webm)|audio\/(mpeg|mp4|wav|webm))$/i;
export const isInlineSafe = (mime: string) => INLINE_SAFE.test(mime);
export const canPreview = (mime: string) => INLINE_SAFE.test(mime) || isGoogleNative(mime);

export function formatBytes(n: number | string | undefined) {
  const bytes = Number(n);
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}

/** What the document-page icon should look like. */
export type FileKind = "folder" | "image" | "pdf" | "doc" | "sheet" | "slides" | "video" | "audio" | "archive" | "file";
export function fileKind(mime: string): FileKind {
  if (mime === FOLDER_MIME) return "folder";
  if (mime.startsWith("image/")) return "image";
  if (mime === "application/pdf") return "pdf";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (/spreadsheet|excel|csv/.test(mime)) return "sheet";
  if (/presentation|powerpoint/.test(mime)) return "slides";
  if (/document|word|text\/|rtf/.test(mime)) return "doc";
  if (/zip|compressed|tar|rar|7z/.test(mime)) return "archive";
  return "file";
}
