# Zilzal Off Road: project dashboard

A team dashboard for planning the **Zilzal Off Road** event. It covers tasks, a Kanban board, the schedule, meeting minutes and documents in one place, and stays in sync live for the whole team.

**Setting it up for the first time? See [SETUP.md](SETUP.md).**

## Roadmap

| Phase | What | Status |
|---|---|---|
| 1 | Foundation: Google sign-in, team & roles, event settings, overview, deploy | ✅ |
| 2 | Tasks + Kanban board (drag & drop, custom columns) | Planned |
| 3 | Schedule: project timeline + event-day run-of-show | Planned |
| 4 | Meetings: agendas, minutes, decisions, action items → tasks | Planned |
| 5 | Documents: Google Drive folder (upload, download, preview, delete) | Planned |
| 6 | Overview polish, reminders/notifications | Planned |

## Stack

- **Next.js 15** (App Router, Server Actions) + **Tailwind CSS**, hosted on **Vercel**
- **Supabase**: Postgres database, Google sign-in, row-level security, realtime
- **Google Drive**: document storage (Phase 5)

## How access works

- Anyone can *attempt* to sign in with Google, but only emails listed in the `members` table get in.
- Roles (`admin`, `editor`, `viewer`) are enforced in the database with row-level security, not just in the UI.
- The database always keeps at least one admin.

## Project layout

```
src/
  app/
    (dashboard)/        signed-in pages: overview, team, settings, tasks, kanban, …
    auth/               OAuth callback + sign-out
    login/              Google sign-in page
  components/           shared UI
  lib/
    supabase/           browser / server / middleware clients
    auth.ts             requireMember / requireAdmin / requireEditor
    activity.ts         activity log helper
supabase/migrations/    database schema (run in order)
```
