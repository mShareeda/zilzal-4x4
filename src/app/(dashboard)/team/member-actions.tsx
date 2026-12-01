"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import type { Role } from "@/lib/types";
import { changeRole, removeMember } from "./actions";

export function MemberActions({ memberId, name, role }: { memberId: string; name: string; role: Role }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2">
        <select
          value={role}
          disabled={pending}
          onChange={(e) =>
            start(async () => {
              const res = await changeRole(memberId, e.target.value as Role);
              setError(res.error);
            })
          }
          className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm dark:border-stone-700 dark:bg-stone-950"
          aria-label={`Role for ${name}`}
        >
          <option value="admin">Admin</option>
          <option value="editor">Editor</option>
          <option value="viewer">Viewer</option>
        </select>
        <button
          disabled={pending}
          onClick={() => {
            if (!confirm(`Remove ${name} from the team? They'll lose access immediately.`)) return;
            start(async () => {
              const res = await removeMember(memberId);
              setError(res.error);
            });
          }}
          className="rounded-lg p-2 text-stone-500 dark:text-stone-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
          title="Remove from team"
          aria-label={`Remove ${name}`}
        >
          <Trash2 className="size-4" />
        </button>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
