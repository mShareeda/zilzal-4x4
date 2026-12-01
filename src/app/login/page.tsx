import { Mountain } from "lucide-react";
import { GoogleSignInButton } from "./google-button";

export const metadata = { title: "Sign in · Zilzal Off Road" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  return (
    <main className="min-h-dvh grid place-items-center bg-stone-950 px-4 text-stone-100">
      <div className="w-full max-w-sm rounded-2xl border border-stone-800 bg-stone-900/70 p-8 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-amber-500 text-stone-950">
            <Mountain className="size-6" />
          </span>
          <div>
            <h1 className="text-lg font-semibold leading-tight">Zilzal Off Road</h1>
            <p className="text-sm text-stone-400">Project dashboard</p>
          </div>
        </div>
        <p className="mb-6 text-sm text-stone-300">
          Sign in with the Google account your team admin invited.
        </p>
        {error && (
          <p className="mb-4 rounded-lg border border-red-900 bg-red-950/60 px-3 py-2 text-sm text-red-200">
            Sign-in didn&apos;t complete. Please try again.
          </p>
        )}
        <GoogleSignInButton next={next} />
      </div>
    </main>
  );
}
