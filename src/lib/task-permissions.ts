import { memberName } from "./tasks";
import type { Role, Task, TeamMember } from "./types";

/**
 * Who may do what with a task. The database enforces exactly these rules (see migration 0009),
 * so these helpers only decide what to show and enable; they can't be used to get around them.
 *
 *   move (progress):   the assigned person, or an admin. A task nobody is assigned to: admins only.
 *   edit / reassign / delete:  the person who created the task, or an admin.
 */
export type Me = { id: string; role: Role };

export function taskPermissions(me: Me, task: Pick<Task, "assignee_id" | "created_by">) {
  const editor = me.role !== "viewer";
  const admin = me.role === "admin";
  return {
    canMove: editor && (admin || (task.assignee_id !== null && task.assignee_id === me.id)),
    canEdit: editor && (admin || (task.created_by !== null && task.created_by === me.id)),
  };
}

const nameOf = (members: TeamMember[], id: string | null) => {
  const m = id ? members.find((x) => x.id === id) : undefined;
  return m ? memberName(m) : null;
};

/** Why this person can't move the task (shown as a tooltip / message). */
export function whyCantMove(task: Pick<Task, "assignee_id">, members: TeamMember[]) {
  const who = nameOf(members, task.assignee_id);
  return who ? `Only ${who} (who it's assigned to) or an admin can change this task's progress.` : "Nobody is assigned to this task yet, so only an admin can move it.";
}

/** Why this person can't edit the task's details. */
export function whyCantEdit(task: Pick<Task, "created_by">, members: TeamMember[]) {
  const who = nameOf(members, task.created_by);
  return who ? `Only ${who} (who created this task) or an admin can edit its details.` : "Only an admin can edit this task's details.";
}
