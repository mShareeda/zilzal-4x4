"use client";

import { useEffect, useState, useTransition } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { saveThemePreference } from "@/app/(dashboard)/preferences-actions";
import { applyTheme, readThemeCookie, writeThemeCookie, type ThemePref } from "@/lib/theme";

const OPTIONS: { value: ThemePref; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Match my device", icon: Monitor },
];

/** Each person's choice is saved to their account, so it follows them to every device. */
export function ThemeSwitcher({ initial }: { initial: ThemePref }) {
  const [pref, setPref] = useState<ThemePref>(initial);
  const [, start] = useTransition();

  // New device or shared computer: make this browser match the signed-in person's saved choice.
  useEffect(() => {
    if (readThemeCookie() !== initial) {
      writeThemeCookie(initial);
      applyTheme(initial);
    }
    setPref(initial);
  }, [initial]);

  // "Match my device" follows the operating system, including when it switches at sunset.
  useEffect(() => {
    if (pref !== "system") return;
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [pref]);

  function choose(next: ThemePref) {
    if (next === pref) return;
    const previous = pref;
    setPref(next);
    applyTheme(next);
    writeThemeCookie(next);
    start(async () => {
      const res = await saveThemePreference(next);
      if (res.error) {
        setPref(previous);
        applyTheme(previous);
        writeThemeCookie(previous);
      }
    });
  }

  return (
    <div role="group" aria-label="Colour theme" className="flex items-center rounded-lg border border-stone-300 p-0.5 dark:border-stone-700">
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          onClick={() => choose(value)}
          aria-pressed={pref === value}
          aria-label={label}
          title={label}
          className={`grid size-7 place-items-center rounded-md transition ${pref === value ? "bg-amber-500 text-stone-950" : "text-stone-500 hover:bg-stone-200 dark:hover:bg-stone-800"}`}
        >
          <Icon className="size-4" />
        </button>
      ))}
    </div>
  );
}
