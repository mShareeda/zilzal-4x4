import type { LucideIcon } from "lucide-react";

export function ComingSoon({ icon: Icon, title, phase, features }: { icon: LucideIcon; title: string; phase: number; features: string[] }) {
  return (
    <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 dark:border-stone-700 dark:bg-stone-900">
      <Icon className="mb-4 size-8 text-amber-500" />
      <h2 className="text-lg font-semibold">{title} arrives in Phase {phase}</h2>
      <p className="mt-1 mb-4 text-sm text-stone-500 dark:text-stone-400">What this page will let the team do:</p>
      <ul className="space-y-1.5 text-sm text-stone-700 dark:text-stone-300">
        {features.map((f) => (
          <li key={f} className="flex gap-2">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-amber-500" />
            {f}
          </li>
        ))}
      </ul>
    </div>
  );
}
