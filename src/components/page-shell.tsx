"use client";

import { usePathname } from "next/navigation";

/** The page area next to the sidebar. Most pages read best in a centred column; the Kanban board uses the full width so every column fits. */
export function PageShell({ children }: { children: React.ReactNode }) {
  const wide = usePathname().startsWith("/kanban");
  return <main className={`mx-auto w-full flex-1 px-4 py-6 sm:px-6 lg:py-8 ${wide ? "max-w-[110rem]" : "max-w-6xl"}`}>{children}</main>;
}
