import { requireMember } from "@/lib/auth";
import { loadTaskData } from "@/lib/task-data";
import { PageHeader } from "@/components/page-header";
import { TasksView } from "./tasks-view";

export const metadata = { title: "Tasks · Zilzal Off Road" };

export default async function TasksPage() {
  const me = await requireMember();
  const { columns, tasks, members } = await loadTaskData();
  return (
    <>
      <PageHeader title="Tasks" description="Everything that needs doing before the event." />
      <TasksView initialColumns={columns} initialTasks={tasks} members={members} meId={me.id} canEdit={me.role !== "viewer"} />
    </>
  );
}
