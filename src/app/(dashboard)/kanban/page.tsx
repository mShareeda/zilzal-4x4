import { KanbanSquare } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";
import { PageHeader } from "@/components/page-header";

export const metadata = { title: "Kanban · Zilzal Off Road" };

export default function Page() {
  return (
    <>
      <PageHeader title="Kanban" description="Drag tasks through the workflow." />
      <ComingSoon icon={KanbanSquare} title="The Kanban board" phase={2} features={["Drag cards between columns", "Add, rename, reorder and delete columns", "Live updates when teammates move cards"]} />
    </>
  );
}
