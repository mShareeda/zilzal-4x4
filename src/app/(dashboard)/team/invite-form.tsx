"use client";

import { useActionState, useEffect, useRef } from "react";
import { inviteMember, type ActionState } from "./actions";

export function InviteForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(inviteMember, {});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="space-y-3">
      <input
        name="email"
        type="email"
        required
        placeholder="name@example.com"
        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/30 dark:border-stone-700 dark:bg-stone-950"
      />
      <select
        name="role"
        defaultValue="editor"
        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-950"
      >
        <option value="editor">Editor: can add, change and delete content</option>
        <option value="viewer">Viewer: read-only</option>
        <option value="admin">Admin: also manages team and settings</option>
      </select>
      <button
        disabled={pending}
        className="w-full rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-stone-950 hover:bg-amber-400 disabled:opacity-60"
      >
        {pending ? "Adding…" : "Add to team"}
      </button>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.message && <p className="text-sm text-emerald-600">{state.message}</p>}
    </form>
  );
}
