-- Zilzal Off Road dashboard: who may change what on a task.
--
--   Move a task (column, position, completion):  the ASSIGNED person, or an admin.
--                                                Tasks nobody is assigned to: admins only.
--   Edit details / reassign / delete:            the task's CREATOR, or an admin.
--   Create a task:                               any editor (the task records who created it).
--   Manage board columns:                        admins only (deleting a column moves its tasks).
--
-- Enforced here, in the database, so it holds no matter how a request is made.
-- Row-level security can't compare a row's old and new values, so a trigger does the field-level check.
-- Requests with no signed-in user (the SQL editor, migrations) are not restricted.
-- Run after 0008_member_preferences.sql.

create or replace function public.enforce_task_permissions()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  me public.members;
begin
  if auth.uid() is null then
    return case when tg_op = 'DELETE' then old else new end;   -- not an API request
  end if;

  me := public.current_member();
  if me.id is null then
    raise exception 'You are not on the team.';
  end if;
  if me.role = 'admin' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if me.role <> 'editor' then
    raise exception 'Viewers have read-only access.';
  end if;

  if tg_op = 'INSERT' then
    new.created_by := me.id;                                    -- you can only create tasks as yourself
    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.created_by is distinct from me.id then
      raise exception 'Only the person who created this task, or an admin, can delete it.';
    end if;
    return old;
  end if;

  -- UPDATE: progress fields need the assignee; everything else needs the creator.
  if (new.column_id    is distinct from old.column_id
   or new.position     is distinct from old.position
   or new.completed_at is distinct from old.completed_at)
     and old.assignee_id is distinct from me.id then
    raise exception 'Only the person this task is assigned to, or an admin, can change its progress.';
  end if;

  if (new.title       is distinct from old.title
   or new.description is distinct from old.description
   or new.priority    is distinct from old.priority
   or new.due_date    is distinct from old.due_date
   or new.labels      is distinct from old.labels
   or new.assignee_id is distinct from old.assignee_id
   or new.created_by  is distinct from old.created_by)
     and old.created_by is distinct from me.id then
    raise exception 'Only the person who created this task, or an admin, can edit or reassign it.';
  end if;

  if new.created_by is distinct from old.created_by then
    raise exception 'The creator of a task can only be changed by an admin.';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_task_permissions() from public, anon, authenticated; -- trigger only

-- Named so it fires after tasks_before_write (which maintains updated_at / completed_at).
drop trigger if exists tasks_enforce_permissions on public.tasks;
create trigger tasks_enforce_permissions
  before insert or update or delete on public.tasks
  for each row execute function public.enforce_task_permissions();

-- Board columns: admins only.
drop policy if exists "columns: editors insert" on public.board_columns;
drop policy if exists "columns: editors update" on public.board_columns;
drop policy if exists "columns: editors delete" on public.board_columns;
drop policy if exists "columns: admins insert"  on public.board_columns;
drop policy if exists "columns: admins update"  on public.board_columns;
drop policy if exists "columns: admins delete"  on public.board_columns;
create policy "columns: admins insert" on public.board_columns for insert to authenticated with check (public.is_admin());
create policy "columns: admins update" on public.board_columns for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "columns: admins delete" on public.board_columns for delete to authenticated using (public.is_admin());
