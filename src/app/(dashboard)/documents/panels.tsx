import { AlertTriangle, FolderOpen, ShieldCheck } from "lucide-react";
import { ghostBtn, inputCls, primaryBtn } from "@/components/ui";

const box = "rounded-2xl border border-stone-200 bg-white p-6 dark:border-stone-800 dark:bg-stone-900";

export function Banner({ tone, children }: { tone: "error" | "success"; children: React.ReactNode }) {
  const cls = tone === "error" ? "border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200" : "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200";
  return (
    <p className={`mb-4 rounded-lg border px-3 py-2 text-sm ${cls}`} role="status">
      {children}
    </p>
  );
}

export function ConnectForm({ redirectUri, label = "Connect Google Drive" }: { redirectUri: string; label?: string }) {
  return (
    <form action="/api/drive/connect" method="get" className="space-y-3">
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Link to the Google Drive folder</span>
        <input name="folder" required placeholder="https://drive.google.com/drive/folders/…" className={inputCls} />
      </label>
      <button className={primaryBtn}>{label}</button>
      <details className="text-sm text-stone-500">
        <summary className="cursor-pointer">What will Google ask me?</summary>
        <div className="mt-2 space-y-2">
          <p>
            Sign in with the Google account that <strong>owns</strong> the folder. Google will show an &ldquo;unverified app&rdquo; warning: click <em>Advanced</em>, then <em>Go to … (unsafe)</em>, then allow access.
          </p>
          <p>
            Google words the permission broadly (&ldquo;see, edit, create and delete your Google Drive files&rdquo;) because it has no folder-only option. The dashboard only ever works inside the folder you give here. It refuses to touch anything else in the account.
          </p>
          <p>
            Google must have this exact redirect address on its list: <code className="rounded bg-stone-100 px-1 py-0.5 text-xs dark:bg-stone-800">{redirectUri}</code>
          </p>
        </div>
      </details>
    </form>
  );
}

export function NotConfiguredPanel({ isAdmin, redirectUri }: { isAdmin: boolean; redirectUri: string }) {
  if (!isAdmin) {
    return (
      <section className={box}>
        <FolderOpen className="mb-3 size-8 text-amber-500" />
        <h2 className="text-lg font-semibold">Documents aren&apos;t set up yet</h2>
        <p className="mt-1 text-sm text-stone-500">An admin needs to connect the team&apos;s Google Drive folder first.</p>
      </section>
    );
  }
  const code = "rounded bg-stone-100 px-1 py-0.5 text-xs dark:bg-stone-800";
  return (
    <section className={box}>
      <FolderOpen className="mb-3 size-8 text-amber-500" />
      <h2 className="text-lg font-semibold">Set up Google Drive (one time)</h2>
      <p className="mt-1 mb-4 text-sm text-stone-500">The server doesn&apos;t have the Google credentials yet. Do these in order:</p>
      <ol className="list-decimal space-y-3 pl-5 text-sm">
        <li>
          In <strong>Google Cloud</strong> → <em>APIs &amp; Services → Library</em>, search <strong>Google Drive API</strong> and click <strong>Enable</strong>.
        </li>
        <li>
          <em>Google Auth Platform → Data Access → Add or remove scopes</em>. Add <code className={code}>https://www.googleapis.com/auth/drive</code>, then <strong>Update</strong> and <strong>Save</strong>.
        </li>
        <li>
          <em>Google Auth Platform → Clients</em> → open your web client → under <strong>Authorized redirect URIs</strong> add <code className={code}>{redirectUri}</code> → <strong>Save</strong>.
        </li>
        <li>
          In <strong>Vercel</strong> → your project → <em>Settings → Environment Variables</em>, add <code className={code}>GOOGLE_CLIENT_ID</code> and <code className={code}>GOOGLE_CLIENT_SECRET</code> (the same client&apos;s ID and secret), then <strong>redeploy</strong>.
        </li>
      </ol>
      <p className="mt-4 flex items-start gap-2 text-sm text-stone-500">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" /> Never paste the client secret into chat or the repository. It belongs only in Vercel.
      </p>
    </section>
  );
}

export function ConnectPanel({ isAdmin, redirectUri }: { isAdmin: boolean; redirectUri: string }) {
  return (
    <section className={box}>
      <FolderOpen className="mb-3 size-8 text-amber-500" />
      <h2 className="text-lg font-semibold">Connect the team&apos;s Google Drive folder</h2>
      {isAdmin ? (
        <>
          <p className="mt-1 mb-4 text-sm text-stone-500">Paste the link to the folder everyone should share. Files stay in your Google Drive, and the team can browse, upload and download them here.</p>
          <ConnectForm redirectUri={redirectUri} />
        </>
      ) : (
        <p className="mt-1 text-sm text-stone-500">An admin needs to connect the team&apos;s Google Drive folder first.</p>
      )}
    </section>
  );
}

export function ErrorPanel({ message, code, isAdmin, redirectUri }: { message: string; code: string; isAdmin: boolean; redirectUri: string }) {
  const reconnect = code === "expired" || code === "not_connected";
  return (
    <section className={box}>
      <AlertTriangle className="mb-3 size-8 text-amber-500" />
      <h2 className="text-lg font-semibold">{reconnect ? "Google Drive needs to be reconnected" : "Couldn't load the documents"}</h2>
      <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">{message}</p>
      {reconnect && (
        <p className="mt-2 text-sm text-stone-500">
          If your Google app is still in <em>Testing</em> mode, Google ends the connection after 7 days. Publishing the app (Google Auth Platform → Audience → Publish app) stops that.
        </p>
      )}
      {isAdmin && reconnect && (
        <div className="mt-4">
          <ConnectForm redirectUri={redirectUri} label="Reconnect Google Drive" />
        </div>
      )}
      {!isAdmin && reconnect && <p className="mt-3 text-sm text-stone-500">Ask an admin to reconnect it.</p>}
      {!reconnect && (
        <a href="/documents" className={`${ghostBtn} mt-4 inline-block`}>Try again</a>
      )}
    </section>
  );
}
