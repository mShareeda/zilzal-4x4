-- Zilzal Off Road dashboard — Phase 2: tasks + Kanban board
-- Board columns double as task statuses, so a task and its Kanban card are one record.
-- Run after 0001_foundation.sql.

create table if not exists public.board_columns (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  position    double precision not null,
  is_done     boolean not null default false,   -- tasks in a "done" column count as completed
  created_at  timestamptz not null default now()
);

create table if not exists public.tasks (
  id            uuid primary key default gen_random_uuid(),
  title         text not null check (char_length(btrim(title)) between 1 and 200),
  description   text check (char_length(description) <= 5000),
  column_id     uuid not null references public.board_columns (id) on delete restrict,
  position      double precision not null default 0,   -- order inside the column
  priority      text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  due_date      date,
  assignee_id   uuid references public.members (id) on delete set null,
  labels        text[] not null default '{}' check (cardinality(labels) <= 10),
  created_by    uuid references public.members (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  completed_at  timestamptz
);

create index if not exists tasks_column_position_idx on public.tasks (column_id, position);
create index if not exists tasks_assignee_idx        on public.tasks (assignee_id);
create index if not exists tasks_due_date_idx        on public.tasks (due_date);

-- Default columns (only on a brand-new board).
insert into public.board_columns (name, position, is_done)
select v.name, v.position, v.is_done
from (values
  ('To Do',                1024::double precision, false),
  ('In Progress',          2048, false),
  ('Waiting on Approval',  3072, false),
  ('Done',                 4096, true)
) as v(name, position, is_done)
where not exists (select 1 from public.board_columns);

-- Keep updated_at / completed_at correct automatically.
create or replace function public.tasks_before_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' or new.column_id is distinct from old.column_id then
    if (select is_done from public.board_columns where id = new.column_id) then
      new.completed_at := coalesce(new.completed_at, now());
    else
      new.completed_at := null;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists tasks_before_write on public.tasks;
create trigger tasks_before_write
  before insert or update on public.tasks
  for each row execute function public.tasks_before_write();

revoke all on function public.tasks_before_write() from public, anon, authenticated; -- trigger only

-- Row-level security: the team reads; admins and editors change; viewers are read-only.
alter table public.board_columns enable row level security;
alter table public.tasks         enable row level security;

drop policy if exists "columns: team can read"   on public.board_columns;
drop policy if exists "columns: editors insert"  on public.board_columns;
drop policy if exists "columns: editors update"  on public.board_columns;
drop policy if exists "columns: editors delete"  on public.board_columns;
create policy "columns: team can read"  on public.board_columns for select to authenticated using (public.is_member());
create policy "columns: editors insert" on public.board_columns for insert to authenticated with check (public.can_edit());
create policy "columns: editors update" on public.board_columns for update to authenticated using (public.can_edit()) with check (public.can_edit());
create policy "columns: editors delete" on public.board_columns for delete to authenticated using (public.can_edit());

drop policy if exists "tasks: team can read"   on public.tasks;
drop policy if exists "tasks: editors insert"  on public.tasks;
drop policy if exists "tasks: editors update"  on public.tasks;
drop policy if exists "tasks: editors delete"  on public.tasks;
create policy "tasks: team can read"  on public.tasks for select to authenticated using (public.is_member());
create policy "tasks: editors insert" on public.tasks for insert to authenticated with check (public.can_edit());
create policy "tasks: editors update" on public.tasks for update to authenticated using (public.can_edit()) with check (public.can_edit());
create policy "tasks: editors delete" on public.tasks for delete to authenticated using (public.can_edit());

-- Live updates for the board and task list.
do $$
declare t text;
begin
  foreach t in array array['tasks', 'board_columns'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
