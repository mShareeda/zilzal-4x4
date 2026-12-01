"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { BoardColumn, Task } from "@/lib/types";

/**
 * Local copy of the board that stays in sync with the database:
 * optimistic updates from this tab, plus live changes from teammates.
 */
export function useTaskData(initialColumns: BoardColumn[], initialTasks: Task[]) {
  const [columns, setColumns] = useState(initialColumns);
  const [tasks, setTasks] = useState(initialTasks);

  const upsertTask = useCallback((task: Task) => {
    setTasks((prev) => (prev.some((t) => t.id === task.id) ? prev.map((t) => (t.id === task.id ? task : t)) : [...prev, task]));
  }, []);
  const removeTask = useCallback((id: string) => setTasks((prev) => prev.filter((t) => t.id !== id)), []);
  const upsertColumn = useCallback((col: BoardColumn) => {
    setColumns((prev) => (prev.some((c) => c.id === col.id) ? prev.map((c) => (c.id === col.id ? col : c)) : [...prev, col]));
  }, []);
  const removeColumn = useCallback((id: string) => setColumns((prev) => prev.filter((c) => c.id !== id)), []);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`board-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, (payload) => {
        if (payload.eventType === "DELETE") removeTask((payload.old as { id: string }).id);
        else {
          const incoming = payload.new as Task;
          // Ignore an echo that is older than what we already have.
          setTasks((prev) => {
            const existing = prev.find((t) => t.id === incoming.id);
            if (existing && existing.updated_at > incoming.updated_at) return prev;
            return existing ? prev.map((t) => (t.id === incoming.id ? incoming : t)) : [...prev, incoming];
          });
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "board_columns" }, (payload) => {
        if (payload.eventType === "DELETE") removeColumn((payload.old as { id: string }).id);
        else upsertColumn(payload.new as BoardColumn);
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [removeTask, removeColumn, upsertColumn]);

  return { columns, tasks, setTasks, upsertTask, removeTask, upsertColumn, removeColumn };
}
