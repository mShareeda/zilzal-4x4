import { ROLE_LABELS, type Role } from "@/lib/types";

const STYLES: Record<Role, string> = {
  admin: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  editor: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200",
  viewer: "bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-300",
};

export function RoleBadge({ role }: { role: Role }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STYLES[role]}`}>{ROLE_LABELS[role]}</span>;
}
