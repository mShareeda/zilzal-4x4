import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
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
        <div className="mb-6 text-center">
          <h1 className="sr-only">Zilzal Off Road</h1>
          <BrandLogo width={260} priority className="mx-auto" />
          <p className="mt-1 text-sm text-stone-400">Project dashboard</p>
        </div>
        <p className="mb-2 text-sm text-stone-300">
          The Zilzal Off Road dashboard is a private tool the event&apos;s organising team uses to plan tasks, the schedule, meetings and shared documents.
        </p>
        <p className="mb-6 text-sm text-stone-400">
          Sign in with the Google account your team admin invited.
        </p>
        {error && (
          <p className="mb-4 rounded-lg border border-red-900 bg-red-950/60 px-3 py-2 text-sm text-red-200">
            Sign-in didn&apos;t complete. Please try again.
          </p>
        )}
        <GoogleSignInButton next={next} />
        <p className="mt-5 flex justify-center gap-4 text-xs text-stone-500">
          <Link href="/privacy" className="hover:text-stone-300 hover:underline">Privacy Policy</Link>
          <Link href="/terms" className="hover:text-stone-300 hover:underline">Terms of Service</Link>
        </p>
      </div>
    </main>
  );
}
