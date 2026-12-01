import { redirect } from "next/navigation";
import { BrandLogo } from "@/components/brand-logo";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata = { title: "Setup needed · Zilzal Off Road" };

export default function SetupPage() {
  if (isSupabaseConfigured) redirect("/");
  return (
    <main className="min-h-dvh grid place-items-center bg-stone-950 px-4 text-stone-100">
      <div className="w-full max-w-lg rounded-2xl border border-stone-800 bg-stone-900/70 p-8">
        <BrandLogo width={200} className="mx-auto mb-5" />
        <h1 className="mb-2 text-lg font-semibold">Almost there: connect Supabase</h1>
        <p className="mb-4 text-sm text-stone-300">
          The dashboard is deployed but doesn&apos;t know which Supabase project to use yet. Add these
          environment variables (in Vercel: Project → Settings → Environment Variables), then redeploy:
        </p>
        <ul className="space-y-1 rounded-lg bg-stone-950 p-4 font-mono text-xs text-amber-300">
          <li>NEXT_PUBLIC_SUPABASE_URL</li>
          <li>NEXT_PUBLIC_SUPABASE_ANON_KEY</li>
        </ul>
        <p className="mt-4 text-sm text-stone-400">See SETUP.md in the repository for the full steps.</p>
      </div>
    </main>
  );
}
