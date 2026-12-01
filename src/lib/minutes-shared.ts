// Helpers for meeting minutes that are safe to use in the browser (no Node-only imports).

export const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Plain-text minutes (written before the rich editor existed) as paragraphs. */
export function textToHtml(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((p) => p.replace(/^\n+|\n+$/g, ""))
    .filter((p) => p.trim())
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/** What the editor should open with, for either storage format. */
export function notesToEditorHtml(notes: string | null | undefined, format: "text" | "html" | undefined): string {
  if (!notes) return "";
  return format === "html" ? notes : textToHtml(notes);
}

/** True when there's nothing worth saving (an empty editor is `<p></p>`). */
export function isEmptyHtml(html: string): boolean {
  if (/<(hr|img)\b/i.test(html)) return false;
  return html.replace(/<[^>]*>/g, "").replace(/&nbsp;|\s/g, "") === "";
}

function inlineText(node: Node): string {
  let out = "";
  node.childNodes.forEach((child) => {
    if (child.nodeType === 3) out += child.nodeValue ?? "";
    else if (child.nodeType === 1) {
      const el = child as Element;
      const tag = el.tagName.toLowerCase();
      if (tag === "br") out += "\n";
      else if (tag === "a") {
        const text = inlineText(el);
        const href = el.getAttribute("href") ?? "";
        out += href && href !== text && href !== `mailto:${text}` ? `${text} (${href})` : text;
      } else out += inlineText(el);
    }
  });
  return out;
}

function listText(list: Element, indent: string): string[] {
  const ordered = list.tagName.toLowerCase() === "ol";
  const lines: string[] = [];
  let n = 1;
  for (const li of Array.from(list.children)) {
    const marker = ordered ? `${n++}.` : "•";
    const own: string[] = [];
    const nested: Element[] = [];
    li.childNodes.forEach((c) => {
      if (c.nodeType === 1 && /^(ul|ol)$/i.test((c as Element).tagName)) nested.push(c as Element);
      else if (c.nodeType === 1) own.push(inlineText(c));
      else own.push(c.nodeValue ?? "");
    });
    lines.push(`${indent}${marker} ${own.join(" ").replace(/\s+/g, " ").trim()}`);
    nested.forEach((l) => lines.push(...listText(l, indent + "  ")));
  }
  return lines;
}

/** Formatted minutes as readable plain text (bullets, numbers, quotes), for copying into chat or email. */
export function htmlToText(html: string): string {
  if (typeof DOMParser === "undefined") {
    return html.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|h2|h3|li|blockquote)>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim();
  }
  const doc = new DOMParser().parseFromString(html, "text/html");
  const blocks: string[] = [];
  for (const el of Array.from(doc.body.children)) {
    const tag = el.tagName.toLowerCase();
    if (tag === "ul" || tag === "ol") blocks.push(listText(el, "").join("\n"));
    else if (tag === "blockquote") blocks.push(inlineText(el).trim().split("\n").map((l) => `> ${l}`).join("\n"));
    else {
      const text = inlineText(el).trim();
      if (text) blocks.push(text);
    }
  }
  return blocks.join("\n\n");
}

/** The minutes as plain text, whichever way they are stored. */
export function notesPlainText(notes: string | null | undefined, format: "text" | "html" | undefined): string {
  if (!notes) return "";
  return format === "html" ? htmlToText(notes) : notes.trim();
}
