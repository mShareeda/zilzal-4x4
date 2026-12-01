"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, Mountain, X } from "lucide-react";
import { ADMIN_NAV_ITEMS, NAV_ITEMS, type NavItem } from "./nav-items";

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
        active ? "bg-amber-500 text-stone-950 font-medium" : "text-stone-300 hover:bg-stone-800 hover:text-white"
      }`}
    >
      <Icon className="size-4 shrink-0" />
      <span className="flex-1">{item.label}</span>
      {item.phase && !active && (
        <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-stone-500">
          soon
        </span>
      )}
    </Link>
  );
}

export function Sidebar({ eventName }: { eventName: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  const content = (
    <div className="flex h-full flex-col gap-6 p-4">
      <Link href="/" className="flex items-center gap-3 px-1">
        <span className="grid size-9 place-items-center rounded-lg bg-amber-500 text-stone-950">
          <Mountain className="size-5" />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-semibold text-white">{eventName}</span>
          <span className="block text-xs text-stone-400">Project dashboard</span>
        </span>
      </Link>
      <nav className="flex flex-col gap-1">
        {NAV_ITEMS.map((item) => (
          <NavLink key={item.href} item={item} active={isActive(item.href)} />
        ))}
      </nav>
      <nav className="mt-auto flex flex-col gap-1 border-t border-stone-800 pt-4">
        {ADMIN_NAV_ITEMS.map((item) => (
          <NavLink key={item.href} item={item} active={isActive(item.href)} />
        ))}
      </nav>
    </div>
  );

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="fixed left-4 top-3.5 z-30 rounded-lg p-2 print:hidden text-stone-700 hover:bg-stone-200 lg:hidden dark:text-stone-200 dark:hover:bg-stone-800"
        aria-label="Open menu"
      >
        <Menu className="size-5" />
      </button>
      <aside className="hidden w-64 shrink-0 bg-stone-950 print:hidden lg:block">
        <div className="sticky top-0 h-dvh">{content}</div>
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-stone-950 shadow-xl">
            <button
              onClick={() => setOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-stone-400 hover:bg-stone-800"
              aria-label="Close menu"
            >
              <X className="size-5" />
            </button>
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
