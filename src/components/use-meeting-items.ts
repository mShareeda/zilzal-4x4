"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { MeetingItem } from "@/lib/types";

/** The items of one meeting: optimistic updates from this tab + live changes from teammates. */
export function useMeetingItems(meetingId: string, initial: MeetingItem[]) {
  const [items, setItems] = useState(initial);

  const upsertItem = useCallback((item: MeetingItem) => {
    setItems((prev) => (prev.some((i) => i.id === item.id) ? prev.map((i) => (i.id === item.id ? item : i)) : [...prev, item]));
  }, []);
  const removeItem = useCallback((id: string) => setItems((prev) => prev.filter((i) => i.id !== id)), []);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`meeting-${meetingId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "meeting_items", filter: `meeting_id=eq.${meetingId}` }, (payload) => {
        if (payload.eventType === "DELETE") return removeItem((payload.old as { id: string }).id);
        const incoming = payload.new as MeetingItem;
        setItems((prev) => {
          const existing = prev.find((i) => i.id === incoming.id);
          if (existing && existing.updated_at > incoming.updated_at) return prev;
          return existing ? prev.map((i) => (i.id === incoming.id ? incoming : i)) : [...prev, incoming];
        });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [meetingId, removeItem]);

  return { items, upsertItem, removeItem };
}
