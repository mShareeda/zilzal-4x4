import { ShieldAlert } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "No access · Zilzal Off Road" };

export default async function NotAuthorizedPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main className="min-h-dvh grid place-items-center bg-stone-950 px-4 text-stone-100">
      <div className="w-full max-w-md rounded-2xl border border-stone-800 bg-stone-900/70 p-8">
        <BrandLogo width={200} className="mx-auto mb-5" />
        <ShieldAlert className="mb-4 size-9 text-amber-500" />
        <h1 className="mb-2 text-lg font-semibold">You haven&apos;t been added to the team yet</h1>
        <p className="mb-6 text-sm text-stone-300">
          {user?.email ? (
            <>
              You&apos;re signed in as <strong className="text-stone-100">{user.email}</strong>, but this
              address isn&apos;t on the Zilzal Off Road team list.
            </>
          ) : (
            <>This Google account isn&apos;t on the Zilzal Off Road team list.</>
          )}{" "}
          Ask a team admin to invite you, then sign in again.
        </p>
        <form action="/auth/signout" method="post">
          <button className="rounded-lg border border-stone-700 px-4 py-2 text-sm hover:bg-stone-800">
            Sign in with a different account
          </button>
        </form>
      </div>
    </main>
  );
}
