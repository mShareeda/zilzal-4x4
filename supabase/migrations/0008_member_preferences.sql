-- Zilzal Off Road dashboard: per-person preferences (starting with light / dark / system theme).
-- Everyone can read and change ONLY their own row. Admins cannot read other people's preferences either.
-- Run after 0007_minutes_rich_text.sql.

create table if not exists public.member_preferences (
  member_id   uuid primary key references public.members (id) on delete cascade,
  theme       text not null default 'system' check (theme in ('light', 'dark', 'system')),
  updated_at  timestamptz not null default now()
);

drop trigger if exists member_preferences_set_updated_at on public.member_preferences;
create trigger member_preferences_set_updated_at before update on public.member_preferences
  for each row execute function public.set_updated_at();

alter table public.member_preferences enable row level security;

drop policy if exists "preferences: own read"   on public.member_preferences;
drop policy if exists "preferences: own insert" on public.member_preferences;
drop policy if exists "preferences: own update" on public.member_preferences;
drop policy if exists "preferences: own delete" on public.member_preferences;
create policy "preferences: own read"   on public.member_preferences for select to authenticated using (member_id = (select (public.current_member()).id));
create policy "preferences: own insert" on public.member_preferences for insert to authenticated with check (member_id = (select (public.current_member()).id));
create policy "preferences: own update" on public.member_preferences for update to authenticated using (member_id = (select (public.current_member()).id)) with check (member_id = (select (public.current_member()).id));
create policy "preferences: own delete" on public.member_preferences for delete to authenticated using (member_id = (select (public.current_member()).id));
