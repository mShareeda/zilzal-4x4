import {
  CalendarClock,
  FolderOpen,
  KanbanSquare,
  LayoutDashboard,
  ListChecks,
  NotebookPen,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; phase?: number };

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/tasks", label: "Tasks", icon: ListChecks, phase: 2 },
  { href: "/kanban", label: "Kanban", icon: KanbanSquare, phase: 2 },
  { href: "/schedule", label: "Schedule", icon: CalendarClock, phase: 3 },
  { href: "/meetings", label: "Meetings", icon: NotebookPen, phase: 4 },
  { href: "/documents", label: "Documents", icon: FolderOpen, phase: 5 },
];

export const ADMIN_NAV_ITEMS: NavItem[] = [
  { href: "/team", label: "Team", icon: Users },
  { href: "/settings", label: "Settings", icon: Settings },
];
