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
