-- Zilzal Off Road dashboard: the activity log ("Recent updates") is visible to admins only.
-- Everyone on the team can still WRITE entries about their own actions (insert policy unchanged),
-- but only admins can read them, in the page and through the live feed.
-- Run after 0005_drive.sql.

drop policy if exists "activity: team can read"   on public.activity_log;
drop policy if exists "activity: admins can read" on public.activity_log;
create policy "activity: admins can read" on public.activity_log for select to authenticated using (public.is_admin());
