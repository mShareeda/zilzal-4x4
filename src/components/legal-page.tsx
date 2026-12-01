import Link from "next/link";
import { BrandLogo } from "./brand-logo";

/** Shared frame for the public Privacy Policy and Terms pages. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-stone-950 px-4 py-10 text-stone-200">
      <article className="mx-auto max-w-2xl">
        <Link href="/login" className="mb-6 inline-block" aria-label="Zilzal Off Road: back to sign in">
          <BrandLogo width={140} />
        </Link>
        <h1 className="text-3xl font-semibold tracking-tight text-white">{title}</h1>
        <p className="mt-1 text-sm text-stone-400">Zilzal Off Road project dashboard · Last updated {updated}</p>
        <div className="mt-8 space-y-6 text-[0.95rem] leading-relaxed [&_a]:text-amber-400 [&_a]:underline [&_h2]:mt-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-white [&_li]:marker:text-stone-500 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-6">
          {children}
        </div>
        <nav className="mt-12 flex gap-4 border-t border-stone-800 pt-5 text-sm text-stone-400" aria-label="Legal">
          <Link href="/privacy" className="hover:text-white hover:underline">Privacy Policy</Link>
          <Link href="/terms" className="hover:text-white hover:underline">Terms of Service</Link>
          <Link href="/login" className="ml-auto hover:text-white hover:underline">Sign in</Link>
        </nav>
      </article>
    </main>
  );
}

/** How people can reach the organisers. Set CONTACT_EMAIL in the server environment to show an address. */
export function ContactLine() {
  const email = process.env.CONTACT_EMAIL?.trim();
  return email ? (
    <>
      Email the organisers at <a href={`mailto:${email}`}>{email}</a>, or ask any admin who invited you.
    </>
  ) : (
    <>Ask the admin who invited you to the dashboard.</>
  );
}
