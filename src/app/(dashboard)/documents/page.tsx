import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { getFile, isFolder, listFolder, resolvePath, type DriveFile, type PathStep } from "@/lib/drive/api";
import { isDriveConfigured } from "@/lib/drive/config";
import { DriveError } from "@/lib/drive/errors";
import { CONNECT_ERRORS } from "@/lib/drive/http";
import { getDriveSession, loadConnection } from "@/lib/drive/session";
import { DocumentsView } from "./documents-view";
import { Banner, ConnectPanel, ErrorPanel, NotConfiguredPanel } from "./panels";

export const metadata = { title: "Documents · Zilzal Off Road" };

type Loaded = { path: PathStep[]; files: DriveFile[]; truncated: boolean; rootId: string; email: string; rootName: string; connectedAt: string };

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ folder?: string; drive?: string; drive_error?: string }> }) {
  const me = await requireMember();
  const sp = await searchParams;
  const isAdmin = me.role === "admin";

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const redirectUri = `${process.env.APP_URL?.trim().replace(/\/+$/, "") || `${proto}://${host}`}/api/drive/callback`;

  const banner = sp.drive_error && CONNECT_ERRORS[sp.drive_error] ? <Banner tone="error">{CONNECT_ERRORS[sp.drive_error]}</Banner> : sp.drive === "connected" ? <Banner tone="success">Google Drive is connected.</Banner> : null;
  const header = <PageHeader title="Documents" description="Files stored in the team's Google Drive folder." />;

  if (!isDriveConfigured()) {
    return (
      <>
        {header}
        {banner}
        <NotConfiguredPanel isAdmin={isAdmin} redirectUri={redirectUri} />
      </>
    );
  }
  if (!(await loadConnection())) {
    return (
      <>
        {header}
        {banner}
        <ConnectPanel isAdmin={isAdmin} redirectUri={redirectUri} />
      </>
    );
  }

  let loaded: Loaded | null = null;
  let failure: { message: string; code: string } | null = null;
  let badFolder = false;
  try {
    const { token, rootId, rootName, email, connectedAt } = await getDriveSession();
    const folderId = sp.folder && /^[A-Za-z0-9_-]{10,}$/.test(sp.folder) ? sp.folder : rootId;
    try {
      const path = await resolvePath(token, rootId, folderId);
      if (folderId !== rootId && !isFolder(await getFile(token, folderId))) throw new DriveError("not_found", "Not a folder");
      const { files, truncated } = await listFolder(token, folderId);
      loaded = { path, files, truncated, rootId, email, rootName, connectedAt };
    } catch (e) {
      if (folderId !== rootId && e instanceof DriveError && (e.code === "outside_root" || e.code === "not_found")) badFolder = true;
      else throw e;
    }
  } catch (e) {
    failure = e instanceof DriveError ? { message: e.message, code: e.code } : { message: "Something went wrong loading Google Drive.", code: "failed" };
    if (!(e instanceof DriveError)) console.error("Documents page error:", e);
  }
  if (badFolder) redirect("/documents");

  return (
    <>
      {header}
      {banner}
      {loaded ? (
        <DocumentsView
          path={loaded.path}
          files={loaded.files}
          truncated={loaded.truncated}
          rootId={loaded.rootId}
          canEdit={me.role !== "viewer"}
          isAdmin={isAdmin}
          connection={{ email: loaded.email, rootName: loaded.rootName, connectedAt: loaded.connectedAt }}
          redirectUri={redirectUri}
        />
      ) : (
        <ErrorPanel message={failure?.message ?? "Unknown error."} code={failure?.code ?? "failed"} isAdmin={isAdmin} redirectUri={redirectUri} />
      )}
    </>
  );
}
