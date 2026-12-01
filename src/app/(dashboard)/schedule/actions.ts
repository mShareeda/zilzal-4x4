"use server";

import { revalidatePath } from "next/cache";
import { actionError } from "@/lib/action-error";
import { requireEditor } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { createClient } from "@/lib/supabase/server";
import { toMinutes } from "@/lib/schedule";
import type { ScheduleItem, ScheduleKind } from "@/lib/types";

export type ItemInput = {
  kind: ScheduleKind;
  title: string;
  description: string;
  start_date: string;
  end_date: string;
  start_time: string;
  end_time: string;
  location: string;
  owner_id: string;
  is_done: boolean;
};

export type ScheduleActionResult = { ok?: boolean; error?: string; item?: ScheduleItem };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function parseInput(input: ItemInput) {
  const title = input.title.trim();
  if (!title) return { error: "Give it a title." };
  if (title.length > 200) return { error: "The title is too long (200 characters max)." };
  if (input.kind !== "milestone" && input.kind !== "run_of_show") return { error: "Unknown item type." };
  if (!DATE_RE.test(input.start_date)) return { error: "Pick a date." };
  if (input.description.length > 5000) return { error: "The description is too long (5000 characters max)." };
  if (input.location.length > 200) return { error: "The location is too long (200 characters max)." };

  const base = {
    kind: input.kind,
    title,
    description: input.description.trim() || null,
    start_date: input.start_date,
    location: input.location.trim() || null,
    owner_id: input.owner_id || null,
    is_done: input.kind === "milestone" ? input.is_done : false,
  };

  if (input.kind === "milestone") {
    const end = input.end_date.trim();
    if (end && !DATE_RE.test(end)) return { error: "The end date isn't valid." };
    if (end && end < input.start_date) return { error: "The end date can't be before the start date." };
    return { value: { ...base, end_date: end && end !== input.start_date ? end : null, start_time: null, end_time: null } };
  }

  if (!TIME_RE.test(input.start_time)) return { error: "Pick a start time." };
  const endTime = input.end_time.trim();
  if (endTime) {
    if (!TIME_RE.test(endTime)) return { error: "The end time isn't valid." };
    if (toMinutes(endTime) <= toMinutes(input.start_time)) return { error: "The end time must be after the start time." };
  }
  return { value: { ...base, end_date: null, start_time: input.start_time, end_time: endTime || null } };
}

const describe = (kind: ScheduleKind) => (kind === "milestone" ? "milestone" : "event-day slot");

export async function createItem(input: ItemInput): Promise<ScheduleActionResult> {
  try {
    const me = await requireEditor();
    const parsed = parseInput(input);
    if ("error" in parsed) return { error: parsed.error };
    const db = await createClient();
    const { data, error } = await db.from("schedule_items").insert({ ...parsed.value, created_by: me.id }).select("*").single<ScheduleItem>();
    if (error) return { error: error.message };
    await logActivity(me, { action: "created", entity_type: "schedule", entity_id: data.id, summary: `added the ${describe(data.kind)} “${data.title}”` });
    revalidatePath("/");
    return { ok: true, item: data };
  } catch (e) {
    return actionError(e);
  }
}

export async function updateItem(id: string, input: ItemInput): Promise<ScheduleActionResult> {
  try {
    const me = await requireEditor();
    const parsed = parseInput(input);
    if ("error" in parsed) return { error: parsed.error };
    const db = await createClient();
    const { data, error } = await db.from("schedule_items").update(parsed.value).eq("id", id).select("*").maybeSingle<ScheduleItem>();
    if (error) return { error: error.message };
    if (!data) return { error: "That item no longer exists." };
    await logActivity(me, { action: "updated", entity_type: "schedule", entity_id: id, summary: `updated the ${describe(data.kind)} “${data.title}”` });
    revalidatePath("/");
    return { ok: true, item: data };
  } catch (e) {
    return actionError(e);
  }
}

/** Tick / untick a milestone. */
export async function setItemDone(id: string, done: boolean): Promise<ScheduleActionResult> {
  try {
    const me = await requireEditor();
    const db = await createClient();
    const { data, error } = await db.from("schedule_items").update({ is_done: done }).eq("id", id).eq("kind", "milestone").select("*").maybeSingle<ScheduleItem>();
    if (error) return { error: error.message };
    if (!data) return { error: "That milestone no longer exists." };
    await logActivity(me, { action: "updated", entity_type: "schedule", entity_id: id, summary: `${done ? "completed" : "reopened"} the milestone “${data.title}”` });
    revalidatePath("/");
    return { ok: true, item: data };
  } catch (e) {
    return actionError(e);
  }
}

/** Drag / resize on the event-day grid. */
export async function setItemTimes(id: string, startTime: string, endTime: string | null): Promise<ScheduleActionResult> {
  try {
    const me = await requireEditor();
    if (!TIME_RE.test(startTime)) return { error: "Invalid start time." };
    if (endTime !== null && (!TIME_RE.test(endTime) || toMinutes(endTime) <= toMinutes(startTime))) return { error: "Invalid end time." };
    const db = await createClient();
    const { data, error } = await db
      .from("schedule_items")
      .update({ start_time: startTime, end_time: endTime })
      .eq("id", id)
      .eq("kind", "run_of_show")
      .select("*")
      .maybeSingle<ScheduleItem>();
    if (error) return { error: error.message };
    if (!data) return { error: "That slot no longer exists." };
    await logActivity(me, { action: "updated", entity_type: "schedule", entity_id: id, summary: `rescheduled “${data.title}” to ${startTime}${endTime ? `–${endTime}` : ""}` });
    return { ok: true, item: data };
  } catch (e) {
    return actionError(e);
  }
}

export async function deleteItem(id: string): Promise<ScheduleActionResult> {
  try {
    const me = await requireEditor();
    const db = await createClient();
    const { data, error } = await db.from("schedule_items").delete().eq("id", id).select("title, kind").maybeSingle();
    if (error) return { error: error.message };
    if (data) await logActivity(me, { action: "deleted", entity_type: "schedule", entity_id: id, summary: `deleted the ${describe(data.kind as ScheduleKind)} “${data.title}”` });
    revalidatePath("/");
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}
