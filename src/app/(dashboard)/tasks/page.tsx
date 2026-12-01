import { ListChecks } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";
import { PageHeader } from "@/components/page-header";

export const metadata = { title: "Tasks · Zilzal Off Road" };

export default function Page() {
  return (
    <>
      <PageHeader title="Tasks" description="Everything that needs doing before the event." />
      <ComingSoon icon={ListChecks} title="Tasks" phase={2} features={["Add, edit and delete tasks", "Assign owners, due dates, priority and labels", "Filter by person, status or due date", "Same tasks appear on the Kanban board"]} />
    </>
  );
}
