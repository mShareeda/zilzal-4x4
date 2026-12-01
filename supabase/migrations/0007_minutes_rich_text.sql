-- Zilzal Off Road dashboard: rich-text meeting minutes.
-- `notes` keeps holding the minutes; `notes_format` says how to read it:
--   'text' = plain text (everything written before the rich editor existed)
--   'html' = formatted minutes, cleaned by the server before it is stored
-- Existing minutes stay 'text' and are shown as normal paragraphs; they become 'html' the next time they are saved.
-- Run after 0006_activity_admin_only.sql.

alter table public.meetings
  add column if not exists notes_format text not null default 'text'
  check (notes_format in ('text', 'html'));
