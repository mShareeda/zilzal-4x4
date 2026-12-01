"use client";

import { Bold, Heading2, Heading3, Italic, Link2, List, ListOrdered, Quote, Redo2, Strikethrough, Underline, Undo2 } from "lucide-react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";

type Props = {
  /** HTML the editor opens with. Read once; the editor owns the content afterwards. */
  initialHtml: string;
  editable: boolean;
  placeholder?: string;
  /** Called on every edit with the current HTML. */
  onChange: (html: string) => void;
  /** Called once the editor has loaded, with its own (normalised) version of the starting HTML. */
  onReady?: (html: string) => void;
  /** Called when focus leaves the whole editor (toolbar included). */
  onBlur?: () => void;
  label?: string;
};

const SAFE_LINK = /^(https?:\/\/|mailto:)/i;

function ToolButton({ active, disabled, label, onClick, children }: { active?: boolean; disabled?: boolean; label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      // Keep the text selection: clicking a toolbar button must not steal focus from the editor.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`grid size-8 place-items-center rounded-md text-stone-600 hover:bg-stone-200 disabled:opacity-30 dark:text-stone-300 dark:hover:bg-stone-700 ${active ? "bg-amber-200 text-amber-900 hover:bg-amber-200 dark:bg-amber-900/60 dark:text-amber-100" : ""}`}
    >
      {children}
    </button>
  );
}

function setLink(editor: Editor) {
  const previous = (editor.getAttributes("link").href as string | undefined) ?? "";
  const input = window.prompt("Link address (for example https://example.com)", previous);
  if (input === null) return;
  const value = input.trim();
  if (!value) return void editor.chain().focus().extendMarkRange("link").unsetLink().run();
  const href = SAFE_LINK.test(value) ? value : /^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(value) ? `https://${value}` : null;
  if (!href) return void window.alert("Please enter a web address starting with https:// (or an email address starting with mailto:).");
  editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
}

function Toolbar({ editor }: { editor: Editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const run = () => editor.chain().focus();
  const sep = <span className="mx-1 h-5 w-px bg-stone-300 dark:bg-stone-700" aria-hidden />;
  return (
    <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5 border-b border-stone-200 bg-stone-50 p-1.5 dark:border-stone-700 dark:bg-stone-950/60">
      <ToolButton label="Bold (Ctrl+B)" active={s.bold} onClick={() => run().toggleBold().run()}><Bold className="size-4" /></ToolButton>
      <ToolButton label="Italic (Ctrl+I)" active={s.italic} onClick={() => run().toggleItalic().run()}><Italic className="size-4" /></ToolButton>
      <ToolButton label="Underline (Ctrl+U)" active={s.underline} onClick={() => run().toggleUnderline().run()}><Underline className="size-4" /></ToolButton>
      <ToolButton label="Strikethrough" active={s.strike} onClick={() => run().toggleStrike().run()}><Strikethrough className="size-4" /></ToolButton>
      {sep}
      <ToolButton label="Heading" active={s.h2} onClick={() => run().toggleHeading({ level: 2 }).run()}><Heading2 className="size-4" /></ToolButton>
      <ToolButton label="Sub-heading" active={s.h3} onClick={() => run().toggleHeading({ level: 3 }).run()}><Heading3 className="size-4" /></ToolButton>
      {sep}
      <ToolButton label="Bullet list" active={s.bullet} onClick={() => run().toggleBulletList().run()}><List className="size-4" /></ToolButton>
      <ToolButton label="Numbered list" active={s.ordered} onClick={() => run().toggleOrderedList().run()}><ListOrdered className="size-4" /></ToolButton>
      <ToolButton label="Quote" active={s.quote} onClick={() => run().toggleBlockquote().run()}><Quote className="size-4" /></ToolButton>
      <ToolButton label="Link" active={s.link} onClick={() => setLink(editor)}><Link2 className="size-4" /></ToolButton>
      {sep}
      <ToolButton label="Undo (Ctrl+Z)" disabled={!s.canUndo} onClick={() => run().undo().run()}><Undo2 className="size-4" /></ToolButton>
      <ToolButton label="Redo (Ctrl+Shift+Z)" disabled={!s.canRedo} onClick={() => run().redo().run()}><Redo2 className="size-4" /></ToolButton>
    </div>
  );
}

export function RichTextEditor({ initialHtml, editable, placeholder, onChange, onReady, onBlur, label = "Editor" }: Props) {
  const editor = useEditor({
    immediatelyRender: false, // the page is rendered on the server first
    editable,
    content: initialHtml,
    extensions: [
      StarterKit.configure({
        // Only what the server-side cleaner allows: headings 2–3, lists, quotes, bold/italic/underline/strike, links.
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        horizontalRule: false,
        link: { openOnClick: false, autolink: true, linkOnPaste: true, protocols: ["mailto"], HTMLAttributes: { target: "_blank", rel: "noopener noreferrer nofollow" } },
      }),
      Placeholder.configure({ placeholder: placeholder ?? "" }),
    ],
    editorProps: { attributes: { class: "minutes-prose", "aria-label": label, role: "textbox", "aria-multiline": "true" } },
    onCreate: ({ editor: e }) => onReady?.(e.getHTML()),
    onUpdate: ({ editor: e }) => onChange(e.getHTML()),
  });

  return (
    <div
      className="overflow-hidden rounded-lg border border-stone-300 bg-white focus-within:border-amber-500 focus-within:ring-2 focus-within:ring-amber-500/30 dark:border-stone-700 dark:bg-stone-950"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onBlur?.();
      }}
    >
      {editable && editor && <Toolbar editor={editor} />}
      <EditorContent editor={editor} className="px-3 py-2.5 text-sm leading-relaxed" />
    </div>
  );
}
