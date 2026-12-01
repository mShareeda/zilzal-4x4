-- Zilzal Off Road dashboard — Phase 4: meetings
-- A meeting has attendees, an agenda, free-text minutes, decisions and action items.
-- Agenda / decisions / actions share one table (meeting_items). An action can be turned
-- into a task on the Kanban board with public.create_task_from_action().
-- Run after 0003_schedule.sql.

create table if not exists public.meetings (
  id            uuid primary key default gen_random_uuid(),
  title         text not null check (char_length(btrim(title)) between 1 and 200),
  meeting_date  date not null,
  start_time    time,
  end_time      time,
  location      text check (char_length(location) <= 200),
  notes         text check (char_length(notes) <= 50000),   -- the minutes
  created_by    uuid references public.members (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint meetings_end_needs_start check (end_time is null or start_time is not null),
  constraint meetings_end_after_start check (end_time is null or end_time > start_time)
);

create index if not exists meetings_date_idx on public.meetings (meeting_date desc);

create table if not exists public.meeting_attendees (
  meeting_id  uuid not null references public.meetings (id) on delete cascade,
  member_id   uuid not null references public.members (id) on delete cascade,
  present     boolean not null default false,
  primary key (meeting_id, member_id)
);

create table if not exists public.meeting_items (
  id                uuid primary key default gen_random_uuid(),
  meeting_id        uuid not null references public.meetings (id) on delete cascade,
  kind              text not null check (kind in ('agenda', 'decision', 'action')),
  title             text not null check (char_length(btrim(title)) between 1 and 500),
  details           text check (char_length(details) <= 5000),
  position          double precision not null default 0,
  duration_minutes  int check (duration_minutes between 1 and 600),      -- agenda only
  assignee_id       uuid references public.members (id) on delete set null,  -- action only
  due_date          date,                                                -- action only
  task_id           uuid references public.tasks (id) on delete set null,    -- action only
  is_done           boolean not null default false,                      -- agenda: covered, action: done
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint meeting_items_fields_match_kind check (
    (kind = 'agenda'   and assignee_id is null and due_date is null and task_id is null)
    or (kind = 'decision' and duration_minutes is null and assignee_id is null and due_date is null and task_id is null and is_done = false)
    or (kind = 'action'   and duration_minutes is null)
  )
);

create index if not exists meeting_items_meeting_idx on public.meeting_items (meeting_id, kind, position);
create index if not exists meeting_items_task_idx    on public.meeting_items (task_id);

-- Keep updated_at fresh.
create or replace function public.set_updated_at()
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
revoke all on function public.set_updated_at() from public, anon, authenticated; -- trigger only

drop trigger if exists meetings_set_updated_at on public.meetings;
create trigger meetings_set_updated_at before update on public.meetings
  for each row execute function public.set_updated_at();
drop trigger if exists meeting_items_set_updated_at on public.meeting_items;
create trigger meeting_items_set_updated_at before update on public.meeting_items
  for each row execute function public.set_updated_at();

-- One click: turn an action item into a task on the board (first non-done column).
-- SECURITY INVOKER on purpose: row-level security applies, so viewers cannot do this.
create or replace function public.create_task_from_action(p_item_id uuid)
returns public.tasks
language plpgsql
set search_path = public
as $$
declare
  v_item    public.meeting_items;
  v_meeting public.meetings;
  v_column  uuid;
  v_pos     double precision;
  v_task    public.tasks;
begin
  select * into v_item from public.meeting_items where id = p_item_id and kind = 'action' for update;
  if not found then raise exception 'That action item no longer exists.'; end if;
  if v_item.task_id is not null then raise exception 'A task was already created for this action.'; end if;

  select * into v_meeting from public.meetings where id = v_item.meeting_id;

  select id into v_column from public.board_columns where not is_done order by position limit 1;
  if v_column is null then select id into v_column from public.board_columns order by position limit 1; end if;
  if v_column is null then raise exception 'The board has no columns.'; end if;

  select coalesce(max(position), 0) + 1024 into v_pos from public.tasks where column_id = v_column;

  insert into public.tasks (title, description, column_id, position, priority, due_date, assignee_id, labels, created_by)
  values (
    left(v_item.title, 200),
    left('From the meeting “' || v_meeting.title || '” on ' || to_char(v_meeting.meeting_date, 'DD Mon YYYY')
         || coalesce(E'\n\n' || v_item.details, ''), 5000),
    v_column, v_pos, 'medium', v_item.due_date, v_item.assignee_id, array['meeting'],
    (public.current_member()).id
  )
  returning * into v_task;

  update public.meeting_items set task_id = v_task.id where id = p_item_id;
  return v_task;
end;
$$;

revoke all on function public.create_task_from_action(uuid) from public, anon;
grant execute on function public.create_task_from_action(uuid) to authenticated;

-- Row-level security: the team reads; admins and editors change; viewers are read-only.
alter table public.meetings          enable row level security;
alter table public.meeting_attendees enable row level security;
alter table public.meeting_items     enable row level security;

do $$
declare t text;
begin
  foreach t in array array['meetings', 'meeting_attendees', 'meeting_items'] loop
    execute format('drop policy if exists "%1$s: team can read" on public.%1$s', t);
    execute format('drop policy if exists "%1$s: editors insert" on public.%1$s', t);
    execute format('drop policy if exists "%1$s: editors update" on public.%1$s', t);
    execute format('drop policy if exists "%1$s: editors delete" on public.%1$s', t);
    execute format('create policy "%1$s: team can read" on public.%1$s for select to authenticated using (public.is_member())', t);
    execute format('create policy "%1$s: editors insert" on public.%1$s for insert to authenticated with check (public.can_edit())', t);
    execute format('create policy "%1$s: editors update" on public.%1$s for update to authenticated using (public.can_edit()) with check (public.can_edit())', t);
    execute format('create policy "%1$s: editors delete" on public.%1$s for delete to authenticated using (public.can_edit())', t);
  end loop;
end $$;

-- Live updates while a meeting is being run.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'meeting_items'
  ) then
    alter publication supabase_realtime add table public.meeting_items;
  end if;
end $$;
