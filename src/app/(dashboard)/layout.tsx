import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/sidebar";
import { Avatar } from "@/components/avatar";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { isThemePref } from "@/lib/theme";
import { RoleBadge } from "@/components/role-badge";
import { LogOut } from "lucide-react";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const member = await requireMember();
  const supabase = await createClient();
  const [{ data: settings }, { data: prefs }] = await Promise.all([
    supabase.from("event_settings").select("event_name").eq("id", 1).maybeSingle(),
    supabase.from("member_preferences").select("theme").eq("member_id", member.id).maybeSingle(),
  ]);
  const theme = isThemePref(prefs?.theme) ? prefs.theme : "system";
  const displayName = member.full_name ?? member.email;

  return (
    <div className="flex min-h-dvh bg-stone-100 text-stone-900 dark:bg-stone-950/95 dark:text-stone-100">
      <Sidebar eventName={settings?.event_name ?? "Zilzal Off Road"} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 print:hidden flex h-16 items-center justify-end gap-3 border-b border-stone-200 bg-stone-100/80 px-4 backdrop-blur sm:px-6 dark:border-stone-800 dark:bg-stone-950/80">
          <div className="flex items-center gap-3">
            <ThemeSwitcher initial={theme} />
            <div className="hidden text-right sm:block">
              <div className="text-sm font-medium leading-tight">{displayName}</div>
              <RoleBadge role={member.role} />
            </div>
            <Avatar name={displayName} src={member.avatar_url} size={34} />
            <form action="/auth/signout" method="post">
              <button
                className="rounded-lg p-2 text-stone-500 hover:bg-stone-200 hover:text-stone-900 dark:hover:bg-stone-800 dark:hover:text-white"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="size-4" />
              </button>
            </form>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
