"use server";

import { revalidatePath } from "next/cache";
import { actionError } from "@/lib/action-error";
import { requireAdmin, requireEditor } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { createClient } from "@/lib/supabase/server";
import { PRIORITIES } from "@/lib/tasks";
import type { BoardColumn, Priority, Task } from "@/lib/types";

export type TaskInput = {
  title: string;
  description: string;
  column_id: string;
  priority: Priority;
  due_date: string;
  assignee_id: string;
  labels: string;
};

export type TaskActionResult = { ok?: boolean; error?: string; task?: Task; column?: BoardColumn };

type Db = Awaited<ReturnType<typeof createClient>>;

function parseInput(input: TaskInput) {
  const title = input.title.trim();
  if (!title) return { error: "Give the task a title." };
  if (title.length > 200) return { error: "The title is too long (200 characters max)." };
  if (!PRIORITIES.includes(input.priority)) return { error: "Pick a priority." };
  const due = input.due_date.trim();
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return { error: "That due date isn't valid." };
  if (input.description.length > 5000) return { error: "The description is too long (5000 characters max)." };
  const labels = [...new Set(input.labels.split(",").map((l) => l.trim()).filter(Boolean))]
    .slice(0, 10)
    .map((l) => l.slice(0, 30));
  return {
    value: {
      title,
      description: input.description.trim() || null,
      column_id: input.column_id,
      priority: input.priority,
      due_date: due || null,
      assignee_id: input.assignee_id || null,
      labels,
    },
  };
}

async function endPosition(db: Db, columnId: string) {
  const { data } = await db.from("tasks").select("position").eq("column_id", columnId).order("position", { ascending: false }).limit(1);
  return (data?.[0]?.position ?? 0) + 1024;
}

async function columnName(db: Db, id: string) {
  const { data } = await db.from("board_columns").select("name").eq("id", id).maybeSingle();
  return data?.name ?? "another column";
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

export async function createTask(input: TaskInput): Promise<TaskActionResult> {
  try {
    const me = await requireEditor();
    const parsed = parseInput(input);
    if ("error" in parsed) return { error: parsed.error };
    const db = await createClient();
    const position = await endPosition(db, parsed.value.column_id);
    const { data, error } = await db
      .from("tasks")
      .insert({ ...parsed.value, position, created_by: me.id })
      .select("*")
      .single<Task>();
    if (error) return { error: error.message };
    await logActivity(me, { action: "created", entity_type: "task", entity_id: data.id, summary: `added the task “${data.title}”` });
    revalidatePath("/");
    return { ok: true, task: data };
  } catch (e) {
    return actionError(e);
  }
}

export async function updateTask(id: string, input: TaskInput): Promise<TaskActionResult> {
  try {
    const me = await requireEditor();
    const parsed = parseInput(input);
    if ("error" in parsed) return { error: parsed.error };
    const db = await createClient();
    const { data: before } = await db.from("tasks").select("*").eq("id", id).maybeSingle<Task>();
    if (!before) return { error: "That task no longer exists." };

    // Send only what actually changed. The database decides who may change what
    // (assignee: progress; creator: details), so untouched fields must stay untouched.
    const v = parsed.value;
    const patch: Record<string, unknown> = {};
    if (v.title !== before.title) patch.title = v.title;
    if (v.description !== (before.description ?? null)) patch.description = v.description;
    if (v.priority !== before.priority) patch.priority = v.priority;
    if (v.due_date !== (before.due_date ?? null)) patch.due_date = v.due_date;
    if (v.assignee_id !== (before.assignee_id ?? null)) patch.assignee_id = v.assignee_id;
    if (JSON.stringify(v.labels) !== JSON.stringify(before.labels ?? [])) patch.labels = v.labels;
    const moved = v.column_id !== before.column_id;
    if (moved) {
      patch.column_id = v.column_id;
      patch.position = await endPosition(db, v.column_id);
    }
    if (Object.keys(patch).length === 0) return { ok: true, task: before };

    const { data, error } = await db.from("tasks").update(patch).eq("id", id).select("*").single<Task>();
    if (error) return { error: error.message };

    await logActivity(me, {
      action: moved ? "moved" : "updated",
      entity_type: "task",
      entity_id: id,
      summary: moved
        ? `moved “${data.title}” to ${await columnName(db, data.column_id)}`
        : `updated the task “${data.title}”`,
    });
    revalidatePath("/");
    return { ok: true, task: data };
  } catch (e) {
    return actionError(e);
  }
}

/** Drag-and-drop / checkbox: change column and/or order. `position` is computed by the client. */
export async function moveTask(id: string, columnId: string, position: number): Promise<TaskActionResult> {
  try {
    const me = await requireEditor();
    if (!Number.isFinite(position)) return { error: "Invalid position." };
    const db = await createClient();
    const { data: before } = await db.from("tasks").select("column_id").eq("id", id).maybeSingle();
    if (!before) return { error: "That task no longer exists." };

    const { data, error } = await db.from("tasks").update({ column_id: columnId, position }).eq("id", id).select("*").single<Task>();
    if (error) return { error: error.message };

    if (before.column_id !== columnId) {
      await logActivity(me, {
        action: "moved",
        entity_type: "task",
        entity_id: id,
        summary: `moved “${data.title}” to ${await columnName(db, columnId)}`,
      });
      revalidatePath("/");
    }
    return { ok: true, task: data };
  } catch (e) {
    return actionError(e);
  }
}

export async function deleteTask(id: string): Promise<TaskActionResult> {
  try {
    const me = await requireEditor();
    const db = await createClient();
    const { data, error } = await db.from("tasks").delete().eq("id", id).select("title").maybeSingle();
    if (error) return { error: error.message };
    if (data) await logActivity(me, { action: "deleted", entity_type: "task", entity_id: id, summary: `deleted the task “${data.title}”` });
    revalidatePath("/");
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

// ---------------------------------------------------------------------------
// Board columns (admins only: deleting a column moves its tasks)
// ---------------------------------------------------------------------------

function cleanName(name: string) {
  const n = name.trim();
  if (!n) return { error: "Give the column a name." };
  if (n.length > 60) return { error: "The name is too long (60 characters max)." };
  return { value: n };
}

export async function createColumn(name: string): Promise<TaskActionResult> {
  try {
    const me = await requireAdmin();
    const clean = cleanName(name);
    if ("error" in clean) return { error: clean.error };
    const db = await createClient();
    const { data: last } = await db.from("board_columns").select("position").order("position", { ascending: false }).limit(1);
    const { data, error } = await db
      .from("board_columns")
      .insert({ name: clean.value, position: (last?.[0]?.position ?? 0) + 1024 })
      .select("*")
      .single<BoardColumn>();
    if (error) return { error: error.message };
    await logActivity(me, { action: "created", entity_type: "column", entity_id: data.id, summary: `added the board column “${data.name}”` });
    return { ok: true, column: data };
  } catch (e) {
    return actionError(e);
  }
}

export async function updateColumn(
  id: string,
  patch: { name?: string; is_done?: boolean; position?: number },
): Promise<TaskActionResult> {
  try {
    const me = await requireAdmin();
    const update: Record<string, unknown> = {};
    if (patch.name !== undefined) {
      const clean = cleanName(patch.name);
      if ("error" in clean) return { error: clean.error };
      update.name = clean.value;
    }
    if (patch.is_done !== undefined) update.is_done = patch.is_done;
    if (patch.position !== undefined) {
      if (!Number.isFinite(patch.position)) return { error: "Invalid position." };
      update.position = patch.position;
    }
    const db = await createClient();
    const { data, error } = await db.from("board_columns").update(update).eq("id", id).select("*").single<BoardColumn>();
    if (error) return { error: error.message };
    if (patch.name !== undefined) {
      await logActivity(me, { action: "updated", entity_type: "column", entity_id: id, summary: `renamed a board column to “${data.name}”` });
    }
    revalidatePath("/");
    return { ok: true, column: data };
  } catch (e) {
    return actionError(e);
  }
}

/** Delete a column. If it still holds tasks, they are moved to `moveToId` first. */
export async function deleteColumn(id: string, moveToId: string | null): Promise<TaskActionResult> {
  try {
    const me = await requireAdmin();
    const db = await createClient();

    const { count: columnCount } = await db.from("board_columns").select("id", { count: "exact", head: true });
    if ((columnCount ?? 0) <= 1) return { error: "The board needs at least one column." };

    const { data: col } = await db.from("board_columns").select("name").eq("id", id).maybeSingle();
    if (!col) return { ok: true };

    const { data: tasks } = await db.from("tasks").select("id").eq("column_id", id).order("position");
    if (tasks && tasks.length > 0) {
      if (!moveToId || moveToId === id) return { error: "Choose a column to move the tasks to." };
      let pos = await endPosition(db, moveToId);
      for (const t of tasks) {
        const { error } = await db.from("tasks").update({ column_id: moveToId, position: pos }).eq("id", t.id);
        if (error) return { error: error.message };
        pos += 1024;
      }
    }

    const { error } = await db.from("board_columns").delete().eq("id", id);
    if (error) return { error: error.message };
    await logActivity(me, { action: "deleted", entity_type: "column", entity_id: id, summary: `deleted the board column “${col.name}”` });
    revalidatePath("/");
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}
