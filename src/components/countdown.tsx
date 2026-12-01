"use client";

import { useEffect, useState } from "react";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 };
}

export function Countdown({ target }: { target: string }) {
  const targetMs = new Date(target).getTime();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (now === null) return <div className="h-16" />;
  const diff = targetMs - now;
  if (diff <= 0) return <p className="text-3xl font-semibold">It&apos;s event time! 🏁</p>;

  const p = parts(diff);
  const units: [number, string][] = [
    [p.days, "days"],
    [p.hours, "hours"],
    [p.minutes, "min"],
    [p.seconds, "sec"],
  ];
  return (
    <div className="flex gap-3 sm:gap-5">
      {units.map(([v, label]) => (
        <div key={label} className="text-center">
          <div className="text-4xl font-semibold tabular-nums sm:text-5xl">{String(v).padStart(2, "0")}</div>
          <div className="text-xs uppercase tracking-wide text-stone-400">{label}</div>
        </div>
      ))}
    </div>
  );
}
