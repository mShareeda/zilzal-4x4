-- Zilzal Off Road dashboard — Phase 1: foundation
-- Team members & roles, event settings, activity log, and row-level security.
-- Run this once in the Supabase SQL editor (or with `supabase db push`).

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.members (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique check (email = lower(email)),
  role          text not null default 'editor' check (role in ('admin', 'editor', 'viewer')),
  user_id       uuid unique references auth.users (id) on delete set null,
  full_name     text,
  avatar_url    text,
  invited_by    uuid references public.members (id) on delete set null,
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz
);

create table if not exists public.event_settings (
  id          int primary key default 1 check (id = 1),
  event_name  text not null default 'Zilzal Off Road',
  event_date  timestamptz,
  location    text,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references public.members (id) on delete set null
);

insert into public.event_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.activity_log (
  id           bigint generated always as identity primary key,
  actor_id     uuid references public.members (id) on delete set null,
  actor_name   text,
  action       text not null,          -- e.g. 'created', 'updated', 'deleted', 'moved'
  entity_type  text not null,          -- e.g. 'member', 'settings', 'task'
  entity_id    text,
  summary      text not null,
  created_at   timestamptz not null default now()
);

create index if not exists activity_log_created_at_idx on public.activity_log (created_at desc);

-- ---------------------------------------------------------------------------
-- Helper functions (security definer so RLS policies can call them safely)
-- ---------------------------------------------------------------------------

create or replace function public.current_member()
returns public.members
language sql
stable
security definer
set search_path = public
as $$
  select m.*
  from public.members m
  where m.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  limit 1;
$$;

create or replace function public.current_member_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.current_member();
$$;

create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_member_role() is not null;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_member_role() = 'admin', false);
$$;

create or replace function public.can_edit()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_member_role() in ('admin', 'editor'), false);
$$;

-- Called right after sign-in: links the Google account to the invited member
-- row and refreshes name/avatar. Returns the member row, or null if the
-- signed-in email was never invited.
create or replace function public.claim_membership()
returns public.members
language plpgsql
security definer
set search_path = public
as $$
declare
  claims jsonb := auth.jwt();
  meta   jsonb := coalesce(claims -> 'user_metadata', '{}'::jsonb);
  result public.members;
begin
  update public.members m
     set user_id      = auth.uid(),
         full_name    = coalesce(meta ->> 'full_name', meta ->> 'name', m.full_name),
         avatar_url   = coalesce(meta ->> 'avatar_url', meta ->> 'picture', m.avatar_url),
         last_seen_at = now()
   where m.email = lower(coalesce(claims ->> 'email', ''))
  returning m.* into result;
  return result;
end;
$$;

-- Never allow the team to end up with zero admins.
create or replace function public.protect_last_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.role = 'admin'
     and (tg_op = 'DELETE' or new.role <> 'admin')
     and (select count(*) from public.members where role = 'admin') <= 1 then
    raise exception 'The team must keep at least one admin.';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

drop trigger if exists members_protect_last_admin on public.members;
create trigger members_protect_last_admin
  before update of role or delete on public.members
  for each row execute function public.protect_last_admin();

-- Lock function execution down to signed-in users.
revoke all on function public.current_member()       from public, anon;
revoke all on function public.current_member_role()  from public, anon;
revoke all on function public.is_member()            from public, anon;
revoke all on function public.is_admin()             from public, anon;
revoke all on function public.can_edit()             from public, anon;
revoke all on function public.claim_membership()     from public, anon;
revoke all on function public.protect_last_admin()  from public, anon, authenticated; -- trigger only
grant execute on function public.current_member()      to authenticated;
grant execute on function public.current_member_role() to authenticated;
grant execute on function public.is_member()           to authenticated;
grant execute on function public.is_admin()            to authenticated;
grant execute on function public.can_edit()            to authenticated;
grant execute on function public.claim_membership()    to authenticated;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.members        enable row level security;
alter table public.event_settings enable row level security;
alter table public.activity_log   enable row level security;

-- members: every team member can see the team; only admins manage it.
drop policy if exists "members: team can read"   on public.members;
drop policy if exists "members: admins insert"   on public.members;
drop policy if exists "members: admins update"   on public.members;
drop policy if exists "members: admins delete"   on public.members;
create policy "members: team can read" on public.members for select to authenticated using (public.is_member());
create policy "members: admins insert" on public.members for insert to authenticated with check (public.is_admin());
create policy "members: admins update" on public.members for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "members: admins delete" on public.members for delete to authenticated using (public.is_admin());

-- event_settings: team reads, admins edit.
drop policy if exists "settings: team can read" on public.event_settings;
drop policy if exists "settings: admins update" on public.event_settings;
create policy "settings: team can read" on public.event_settings for select to authenticated using (public.is_member());
create policy "settings: admins update" on public.event_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- activity_log: team reads; members write entries only as themselves.
drop policy if exists "activity: team can read"  on public.activity_log;
drop policy if exists "activity: members insert" on public.activity_log;
create policy "activity: team can read"  on public.activity_log for select to authenticated using (public.is_member());
create policy "activity: members insert" on public.activity_log for insert to authenticated
  with check (public.is_member() and actor_id = (public.current_member()).id);

-- Live updates for the activity feed.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'activity_log'
  ) then
    alter publication supabase_realtime add table public.activity_log;
  end if;
end $$;
