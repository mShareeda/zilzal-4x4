"use server";

import { revalidatePath } from "next/cache";
import { actionError } from "@/lib/action-error";
import { requireEditor } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { createClient } from "@/lib/supabase/server";
import { sanitizeMinutes } from "@/lib/minutes";
import { isEmptyHtml } from "@/lib/minutes-shared";
import { toMinutes } from "@/lib/schedule";
import type { Meeting, MeetingAttendee, MeetingItem, MeetingItemKind, Task } from "@/lib/types";

export type MeetingInput = {
  title: string;
  meeting_date: string;
  start_time: string;
  end_time: string;
  location: string;
  attendee_ids?: string[];
};

export type ItemFields = {
  title: string;
  details?: string;
  duration_minutes?: number | null;
  assignee_id?: string | null;
  due_date?: string | null;
};

export type MeetingActionResult = {
  ok?: boolean;
  error?: string;
  conflict?: boolean;
  id?: string;
  meeting?: Meeting;
  item?: MeetingItem;
  task?: Task;
  attendee?: MeetingAttendee;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const KINDS: MeetingItemKind[] = ["agenda", "decision", "action"];

function parseMeeting(input: MeetingInput) {
  const title = input.title.trim();
  if (!title) return { error: "Give the meeting a title." };
  if (title.length > 200) return { error: "The title is too long (200 characters max)." };
  if (!DATE_RE.test(input.meeting_date)) return { error: "Pick a date." };
  const start = input.start_time.trim();
  const end = input.end_time.trim();
  if (start && !TIME_RE.test(start)) return { error: "The start time isn't valid." };
  if (end && !start) return { error: "Add a start time, or clear the end time." };
  if (end && !TIME_RE.test(end)) return { error: "The end time isn't valid." };
  if (end && toMinutes(end) <= toMinutes(start)) return { error: "The end time must be after the start time." };
  if (input.location.length > 200) return { error: "The location is too long (200 characters max)." };
  return {
    value: {
      title,
      meeting_date: input.meeting_date,
      start_time: start || null,
      end_time: end || null,
      location: input.location.trim() || null,
    },
  };
}

function parseItem(kind: MeetingItemKind, f: ItemFields) {
  const title = f.title.trim();
  if (!title) return { error: "Write something first." };
  if (title.length > 500) return { error: "That's too long (500 characters max)." };
  if ((f.details ?? "").length > 5000) return { error: "The details are too long (5000 characters max)." };
  const due = (f.due_date ?? "").trim();
  if (due && !DATE_RE.test(due)) return { error: "The due date isn't valid." };
  const minutes = f.duration_minutes ?? null;
  if (minutes !== null && (!Number.isInteger(minutes) || minutes < 1 || minutes > 600)) return { error: "Duration must be 1–600 minutes." };

  const base = { title, details: (f.details ?? "").trim() || null };
  if (kind === "agenda") return { value: { ...base, duration_minutes: minutes, assignee_id: null, due_date: null } };
  if (kind === "decision") return { value: { ...base, duration_minutes: null, assignee_id: null, due_date: null } };
  return { value: { ...base, duration_minutes: null, assignee_id: f.assignee_id || null, due_date: due || null } };
}

// ---------------------------------------------------------------------------
// Meetings
// ---------------------------------------------------------------------------

export async function createMeeting(input: MeetingInput): Promise<MeetingActionResult> {
  try {
    const me = await requireEditor();
    const parsed = parseMeeting(input);
    if ("error" in parsed) return { error: parsed.error };
    const db = await createClient();
    const { data, error } = await db.from("meetings").insert({ ...parsed.value, created_by: me.id }).select("*").single<Meeting>();
    if (error) return { error: error.message };

    const ids = [...new Set(input.attendee_ids ?? [])];
    if (ids.length) {
      const { error: attError } = await db.from("meeting_attendees").insert(ids.map((member_id) => ({ meeting_id: data.id, member_id })));
      if (attError) return { error: attError.message };
    }
    await logActivity(me, { action: "created", entity_type: "meeting", entity_id: data.id, summary: `scheduled the meeting “${data.title}”` });
    revalidatePath("/");
    return { ok: true, id: data.id, meeting: data };
  } catch (e) {
    return actionError(e);
  }
}

export async function updateMeeting(id: string, input: MeetingInput): Promise<MeetingActionResult> {
  try {
    const me = await requireEditor();
    const parsed = parseMeeting(input);
    if ("error" in parsed) return { error: parsed.error };
    const db = await createClient();
    const { data, error } = await db.from("meetings").update(parsed.value).eq("id", id).select("*").maybeSingle<Meeting>();
    if (error) return { error: error.message };
    if (!data) return { error: "That meeting no longer exists." };
    await logActivity(me, { action: "updated", entity_type: "meeting", entity_id: id, summary: `updated the meeting “${data.title}”` });
    revalidatePath("/");
    return { ok: true, meeting: data };
  } catch (e) {
    return actionError(e);
  }
}

/**
 * Save the minutes (formatted HTML from the editor). The server cleans the HTML first, so only the editor's
 * own formatting is ever stored. Refuses if someone else saved in the meantime, so nobody's notes get overwritten silently.
 */
export async function saveNotes(id: string, html: string, expectedUpdatedAt: string): Promise<MeetingActionResult> {
  try {
    const me = await requireEditor();
    if (typeof html !== "string" || html.length > 200_000) return { error: "The minutes are too long." };
    const clean = sanitizeMinutes(html);
    if (clean.length > 50000) return { error: "The minutes are too long (about 50,000 characters including formatting). Try splitting them into a second document." };
    const db = await createClient();
    const { data, error } = await db
      .from("meetings")
      .update({ notes: isEmptyHtml(clean) ? null : clean, notes_format: "html" })
      .eq("id", id)
      .eq("updated_at", expectedUpdatedAt)
      .select("*")
      .maybeSingle<Meeting>();
    if (error) return { error: error.message };
    if (!data) return { conflict: true, error: "Someone else changed this meeting while you were typing. Copy your text, reload the page, then paste it back in." };
    await logActivity(me, { action: "updated", entity_type: "meeting", entity_id: id, summary: `updated the minutes of “${data.title}”` });
    return { ok: true, meeting: data };
  } catch (e) {
    return actionError(e);
  }
}

export async function deleteMeeting(id: string): Promise<MeetingActionResult> {
  try {
    const me = await requireEditor();
    const db = await createClient();
    const { data, error } = await db.from("meetings").delete().eq("id", id).select("title").maybeSingle();
    if (error) return { error: error.message };
    if (data) await logActivity(me, { action: "deleted", entity_type: "meeting", entity_id: id, summary: `deleted the meeting “${data.title}”` });
    revalidatePath("/");
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

// ---------------------------------------------------------------------------
// Attendees
// ---------------------------------------------------------------------------

export async function addAttendee(meetingId: string, memberId: string): Promise<MeetingActionResult> {
  try {
    await requireEditor();
    const db = await createClient();
    const { data, error } = await db.from("meeting_attendees").insert({ meeting_id: meetingId, member_id: memberId }).select("*").single<MeetingAttendee>();
    if (error) return { error: error.code === "23505" ? "They're already on the list." : error.message };
    return { ok: true, attendee: data };
  } catch (e) {
    return actionError(e);
  }
}

export async function removeAttendee(meetingId: string, memberId: string): Promise<MeetingActionResult> {
  try {
    await requireEditor();
    const db = await createClient();
    const { error } = await db.from("meeting_attendees").delete().eq("meeting_id", meetingId).eq("member_id", memberId);
    return error ? { error: error.message } : { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

export async function setPresent(meetingId: string, memberId: string, present: boolean): Promise<MeetingActionResult> {
  try {
    await requireEditor();
    const db = await createClient();
    const { data, error } = await db
      .from("meeting_attendees")
      .update({ present })
      .eq("meeting_id", meetingId)
      .eq("member_id", memberId)
      .select("*")
      .maybeSingle<MeetingAttendee>();
    if (error) return { error: error.message };
    return { ok: true, attendee: data ?? undefined };
  } catch (e) {
    return actionError(e);
  }
}

// ---------------------------------------------------------------------------
// Agenda items, decisions and action items
// ---------------------------------------------------------------------------

export async function addItem(meetingId: string, kind: MeetingItemKind, fields: ItemFields): Promise<MeetingActionResult> {
  try {
    await requireEditor();
    if (!KINDS.includes(kind)) return { error: "Unknown item type." };
    const parsed = parseItem(kind, fields);
    if ("error" in parsed) return { error: parsed.error };
    const db = await createClient();
    const { data: last } = await db.from("meeting_items").select("position").eq("meeting_id", meetingId).eq("kind", kind).order("position", { ascending: false }).limit(1);
    const { data, error } = await db
      .from("meeting_items")
      .insert({ ...parsed.value, meeting_id: meetingId, kind, position: (last?.[0]?.position ?? 0) + 1024 })
      .select("*")
      .single<MeetingItem>();
    if (error) return { error: error.message };
    return { ok: true, item: data };
  } catch (e) {
    return actionError(e);
  }
}

export async function updateItem(id: string, kind: MeetingItemKind, fields: ItemFields): Promise<MeetingActionResult> {
  try {
    await requireEditor();
    const parsed = parseItem(kind, fields);
    if ("error" in parsed) return { error: parsed.error };
    const db = await createClient();
    const { data, error } = await db.from("meeting_items").update(parsed.value).eq("id", id).eq("kind", kind).select("*").maybeSingle<MeetingItem>();
    if (error) return { error: error.message };
    if (!data) return { error: "That item no longer exists." };
    return { ok: true, item: data };
  } catch (e) {
    return actionError(e);
  }
}

export async function setItemDone(id: string, done: boolean): Promise<MeetingActionResult> {
  try {
    await requireEditor();
    const db = await createClient();
    const { data, error } = await db.from("meeting_items").update({ is_done: done }).eq("id", id).neq("kind", "decision").select("*").maybeSingle<MeetingItem>();
    if (error) return { error: error.message };
    if (!data) return { error: "That item no longer exists." };
    return { ok: true, item: data };
  } catch (e) {
    return actionError(e);
  }
}

export async function moveItem(id: string, position: number): Promise<MeetingActionResult> {
  try {
    await requireEditor();
    if (!Number.isFinite(position)) return { error: "Invalid position." };
    const db = await createClient();
    const { data, error } = await db.from("meeting_items").update({ position }).eq("id", id).select("*").maybeSingle<MeetingItem>();
    if (error) return { error: error.message };
    return { ok: true, item: data ?? undefined };
  } catch (e) {
    return actionError(e);
  }
}

export async function deleteItem(id: string): Promise<MeetingActionResult> {
  try {
    await requireEditor();
    const db = await createClient();
    const { error } = await db.from("meeting_items").delete().eq("id", id);
    return error ? { error: error.message } : { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

/** One click: turn an action item into a task on the Kanban board. */
export async function createTaskFromAction(itemId: string): Promise<MeetingActionResult> {
  try {
    const me = await requireEditor();
    const db = await createClient();
    const { data: task, error } = await db.rpc("create_task_from_action", { p_item_id: itemId }).single<Task>();
    if (error) return { error: error.message };
    const { data: item } = await db.from("meeting_items").select("*").eq("id", itemId).maybeSingle<MeetingItem>();
    await logActivity(me, { action: "created", entity_type: "task", entity_id: task.id, summary: `created the task “${task.title}” from a meeting action` });
    revalidatePath("/");
    return { ok: true, task, item: item ?? undefined };
  } catch (e) {
    return actionError(e);
  }
}
