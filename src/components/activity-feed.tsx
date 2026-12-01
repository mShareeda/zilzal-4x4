"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { ActivityEntry } from "@/lib/types";

function timeAgo(iso: string) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function ActivityFeed({ initial }: { initial: ActivityEntry[] }) {
  const [items, setItems] = useState(initial);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("activity-feed")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "activity_log" }, (payload) =>
        setItems((prev) => [payload.new as ActivityEntry, ...prev].slice(0, 30)),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (items.length === 0) {
    return <p className="text-sm text-stone-500">Nothing yet. Changes the team makes will show up here live.</p>;
  }

  return (
    <ol className="space-y-3">
      {items.map((item) => (
        <li key={item.id} className="flex gap-3 text-sm">
          <span className="mt-1.5 size-2 shrink-0 rounded-full bg-amber-500" />
          <div className="min-w-0 flex-1">
            <span className="font-medium">{item.actor_name ?? "Someone"}</span>{" "}
            <span className="text-stone-600 dark:text-stone-300">{item.summary}</span>
          </div>
          <time className="shrink-0 text-xs text-stone-500 dark:text-stone-400" dateTime={item.created_at}>
            {timeAgo(item.created_at)}
          </time>
        </li>
      ))}
    </ol>
  );
}
