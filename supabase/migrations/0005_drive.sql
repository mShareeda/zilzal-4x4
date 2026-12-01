-- Zilzal Off Road dashboard — Phase 5: documents (Google Drive)
-- Stores ONE connection: which Drive folder the team shares, and the folder owner's
-- Google refresh token, encrypted by the app (AES-256-GCM, key derived from the
-- Google client secret that only exists in the server's environment). The database
-- only ever holds ciphertext, which is useless without that secret.
-- Run after 0004_meetings.sql.

create table if not exists public.drive_connection (
  id                  int primary key default 1 check (id = 1),
  root_folder_id      text not null check (root_folder_id ~ '^[A-Za-z0-9_-]{10,}$'),
  root_folder_name    text not null,
  account_email       text not null,
  refresh_token_enc   text not null,
  connected_by        uuid references public.members (id) on delete set null,
  connected_at        timestamptz not null default now()
);

alter table public.drive_connection enable row level security;

-- Team members read the row (the server needs the ciphertext to act for them);
-- only admins connect, reconnect or disconnect.
drop policy if exists "drive: team can read"   on public.drive_connection;
drop policy if exists "drive: admins insert"   on public.drive_connection;
drop policy if exists "drive: admins update"   on public.drive_connection;
drop policy if exists "drive: admins delete"   on public.drive_connection;
create policy "drive: team can read"  on public.drive_connection for select to authenticated using (public.is_member());
create policy "drive: admins insert"  on public.drive_connection for insert to authenticated with check (public.is_admin());
create policy "drive: admins update"  on public.drive_connection for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "drive: admins delete"  on public.drive_connection for delete to authenticated using (public.is_admin());
