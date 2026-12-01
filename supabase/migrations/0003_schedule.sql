-- Zilzal Off Road dashboard — Phase 3: schedule
-- One table holds both views:
--   kind = 'milestone'     -> project timeline (a date, or a date range)
--   kind = 'run_of_show'   -> event-day plan (a date + start/end time, local wall-clock time)
-- Dates and times are plain local values on purpose (no timezone conversion surprises).
-- Run after 0002_tasks_kanban.sql.

create table if not exists public.schedule_items (
  id           uuid primary key default gen_random_uuid(),
  kind         text not null check (kind in ('milestone', 'run_of_show')),
  title        text not null check (char_length(btrim(title)) between 1 and 200),
  description  text check (char_length(description) <= 5000),
  start_date   date not null,
  end_date     date,                 -- milestones only: optional end of a range
  start_time   time,                 -- run_of_show only
  end_time     time,                 -- run_of_show only (optional)
  location     text check (char_length(location) <= 200),
  owner_id     uuid references public.members (id) on delete set null,
  is_done      boolean not null default false,
  created_by   uuid references public.members (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint schedule_end_after_start check (end_date is null or end_date >= start_date),
  constraint schedule_times_match_kind check (
    (kind = 'run_of_show' and start_time is not null and end_date is null)
    or (kind = 'milestone' and start_time is null and end_time is null)
  ),
  constraint schedule_end_time_after_start check (end_time is null or end_time > start_time)
);

create index if not exists schedule_items_kind_date_idx on public.schedule_items (kind, start_date, start_time);

create or replace function public.schedule_items_before_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists schedule_items_before_write on public.schedule_items;
create trigger schedule_items_before_write
  before insert or update on public.schedule_items
  for each row execute function public.schedule_items_before_write();

revoke all on function public.schedule_items_before_write() from public, anon, authenticated; -- trigger only

alter table public.schedule_items enable row level security;

drop policy if exists "schedule: team can read"   on public.schedule_items;
drop policy if exists "schedule: editors insert"  on public.schedule_items;
drop policy if exists "schedule: editors update"  on public.schedule_items;
drop policy if exists "schedule: editors delete"  on public.schedule_items;
create policy "schedule: team can read"  on public.schedule_items for select to authenticated using (public.is_member());
create policy "schedule: editors insert" on public.schedule_items for insert to authenticated with check (public.can_edit());
create policy "schedule: editors update" on public.schedule_items for update to authenticated using (public.can_edit()) with check (public.can_edit());
create policy "schedule: editors delete" on public.schedule_items for delete to authenticated using (public.can_edit());

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'schedule_items'
  ) then
    alter publication supabase_realtime add table public.schedule_items;
  end if;
end $$;
