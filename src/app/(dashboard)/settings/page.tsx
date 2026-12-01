import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { EventSettings } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { SettingsForm } from "./settings-form";

export const metadata = { title: "Settings · Zilzal Off Road" };

export default async function SettingsPage() {
  const me = await requireMember();
  const supabase = await createClient();
  const { data } = await supabase.from("event_settings").select("*").eq("id", 1).maybeSingle<EventSettings>();

  return (
    <>
      <PageHeader title="Settings" description="Event details shown across the dashboard." />
      <section className="max-w-xl rounded-2xl border border-stone-200 bg-white p-6 dark:border-stone-800 dark:bg-stone-900">
        <SettingsForm settings={data} canEdit={me.role === "admin"} />
      </section>
    </>
  );
}
