import sanitizeHtml from "sanitize-html";

// Formatted minutes are shared with the whole team, so the server cleans them before storing:
// only the formatting the editor offers survives. Scripts, event handlers, styles, images,
// iframes and `javascript:` links are all removed, whatever a client sends.
const SAFE_LINK = /^(https?:\/\/|mailto:)/i;

export function sanitizeMinutes(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ["p", "br", "strong", "em", "u", "s", "h2", "h3", "ul", "ol", "li", "blockquote", "a"],
    allowedAttributes: { a: ["href", "target", "rel"] },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesAppliedToAttributes: ["href"],
    allowProtocolRelative: false,
    transformTags: {
      a: (_tag, attribs): { tagName: string; attribs: Record<string, string> } => {
        const href = (attribs.href ?? "").replace(/[\u0000- \u007f-\u009f]/g, "");
        // A link without a safe address becomes plain text (span isn't allowed, so only its text is kept).
        if (!SAFE_LINK.test(href)) return { tagName: "span", attribs: {} };
        return { tagName: "a", attribs: { href: (attribs.href ?? "").trim(), target: "_blank", rel: "noopener noreferrer nofollow" } };
      },
    },
  }).trim();
}
