"use client";

import { useActionState, useEffect, useState } from "react";
import type { EventSettings } from "@/lib/types";
import { saveSettings, type SettingsState } from "./actions";

function toLocalInput(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const inputCls =
  "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/30 disabled:bg-stone-100 disabled:text-stone-500 dark:border-stone-700 dark:bg-stone-950 dark:disabled:bg-stone-900";

export function SettingsForm({ settings, canEdit }: { settings: EventSettings | null; canEdit: boolean }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSettings, {});
  // Local time formatting must run in the browser.
  const [dateValue, setDateValue] = useState<string | null>(null);
  const [tzOffset, setTzOffset] = useState(0);
  useEffect(() => {
    setDateValue(toLocalInput(settings?.event_date));
    setTzOffset(new Date().getTimezoneOffset());
  }, [settings?.event_date]);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="tz_offset" value={tzOffset} />
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Event name</span>
        <input name="event_name" required defaultValue={settings?.event_name ?? "Zilzal Off Road"} disabled={!canEdit} className={inputCls} />
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Event start</span>
        {dateValue !== null && (
          <input name="event_date" type="datetime-local" defaultValue={dateValue} disabled={!canEdit} className={inputCls} />
        )}
        <span className="block text-xs text-stone-500">Drives the countdown on the Overview page.</span>
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Location</span>
        <input name="location" defaultValue={settings?.location ?? ""} placeholder="e.g. Sakhir desert" disabled={!canEdit} className={inputCls} />
      </label>
      {canEdit ? (
        <div className="flex items-center gap-3">
          <button disabled={pending} className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-stone-950 hover:bg-amber-400 disabled:opacity-60">
            {pending ? "Saving…" : "Save changes"}
          </button>
          {state.ok && <span className="text-sm text-emerald-600">Saved</span>}
          {state.error && <span className="text-sm text-red-600">{state.error}</span>}
        </div>
      ) : (
        <p className="text-sm text-stone-500">Only admins can change these settings.</p>
      )}
    </form>
  );
}
