import { NotebookPen } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";
import { PageHeader } from "@/components/page-header";

export const metadata = { title: "Meetings · Zilzal Off Road" };

export default function Page() {
  return (
    <>
      <PageHeader title="Meetings" description="Agendas, minutes, decisions and action items." />
      <ComingSoon icon={NotebookPen} title="Meetings" phase={4} features={["Agenda and attendees for each meeting", "Minutes, notes and decisions", "Turn action items into tasks in one click"]} />
    </>
  );
}
