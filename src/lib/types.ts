export type Role = "admin" | "editor" | "viewer";

export type Member = {
  id: string;
  email: string;
  role: Role;
  user_id: string | null;
  full_name: string | null;
  avatar_url: string | null;
  invited_by: string | null;
  created_at: string;
  last_seen_at: string | null;
};

export type EventSettings = {
  id: number;
  event_name: string;
  event_date: string | null;
  location: string | null;
  updated_at: string;
  updated_by: string | null;
};

export type ActivityEntry = {
  id: number;
  actor_id: string | null;
  actor_name: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  created_at: string;
};

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  editor: "Editor",
  viewer: "Viewer",
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  admin: "Manages the team and settings, plus everything an editor can do",
  editor: "Can add, change and delete content",
  viewer: "Read-only access",
};

export type Priority = "low" | "medium" | "high" | "urgent";

export type BoardColumn = {
  id: string;
  name: string;
  position: number;
  is_done: boolean;
  created_at: string;
};

export type Task = {
  id: string;
  title: string;
  description: string | null;
  column_id: string;
  position: number;
  priority: Priority;
  due_date: string | null; // YYYY-MM-DD
  assignee_id: string | null;
  labels: string[];
  created_by: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
};

export type TeamMember = Pick<Member, "id" | "email" | "full_name" | "avatar_url">;

export type ScheduleKind = "milestone" | "run_of_show";

export type ScheduleItem = {
  id: string;
  kind: ScheduleKind;
  title: string;
  description: string | null;
  start_date: string; // YYYY-MM-DD
  end_date: string | null; // milestones only
  start_time: string | null; // "HH:MM:SS" (run of show only)
  end_time: string | null;
  location: string | null;
  owner_id: string | null;
  is_done: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type Meeting = {
  id: string;
  title: string;
  meeting_date: string; // YYYY-MM-DD
  start_time: string | null; // "HH:MM:SS"
  end_time: string | null;
  location: string | null;
  notes: string | null; // the minutes
  notes_format: "text" | "html"; // plain text (older minutes) or formatted HTML
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type MeetingItemKind = "agenda" | "decision" | "action";

export type MeetingItem = {
  id: string;
  meeting_id: string;
  kind: MeetingItemKind;
  title: string;
  details: string | null;
  position: number;
  duration_minutes: number | null; // agenda only
  assignee_id: string | null; // action only
  due_date: string | null; // action only
  task_id: string | null; // action only: the task created from it
  is_done: boolean;
  created_at: string;
  updated_at: string;
};

export type MeetingAttendee = { meeting_id: string; member_id: string; present: boolean };
