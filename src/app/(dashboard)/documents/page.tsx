import { FolderOpen } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";
import { PageHeader } from "@/components/page-header";

export const metadata = { title: "Documents · Zilzal Off Road" };

export default function Page() {
  return (
    <>
      <PageHeader title="Documents" description="Files stored in the team's Google Drive folder." />
      <ComingSoon icon={FolderOpen} title="Documents" phase={5} features={["Browse the Zilzal 4x4 Google Drive folder", "Upload, download, preview, rename and delete files", "Organise files into folders"]} />
    </>
  );
}
