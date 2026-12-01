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
      <PageHeader
        title="Kanban"
        description={
          me.role === "admin"
            ? "Drag tasks between columns as work moves forward. As an admin you can move any task."
            : me.role === "editor"
              ? "Drag the tasks assigned to you to update their progress. Others' tasks show a lock."
              : "Where every task stands. Read-only."
        }
      />
      <KanbanBoard initialColumns={columns} initialTasks={tasks} members={members} me={{ id: me.id, role: me.role }} />
    </>
  );
}
