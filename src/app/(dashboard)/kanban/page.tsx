import { requireMember } from "@/lib/auth";
import { loadTaskData } from "@/lib/task-data";
import { PageHeader } from "@/components/page-header";
import { KanbanBoard } from "./kanban-board";

export const metadata = { title: "Kanban · Zilzal Off Road" };

export default async function KanbanPage() {
  const me = await requireMember();
  const { columns, tasks, members } = await loadTaskData();
  return (
    <>
      <PageHeader title="Kanban" description="Drag tasks between columns as work moves forward." />
      <KanbanBoard initialColumns={columns} initialTasks={tasks} members={members} canEdit={me.role !== "viewer"} />
    </>
  );
}
