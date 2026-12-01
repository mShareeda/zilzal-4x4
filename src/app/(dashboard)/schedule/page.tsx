import { CalendarClock } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";
import { PageHeader } from "@/components/page-header";

export const metadata = { title: "Schedule · Zilzal Off Road" };

export default function Page() {
  return (
    <>
      <PageHeader title="Schedule" description="Project timeline and event-day run-of-show." />
      <ComingSoon icon={CalendarClock} title="The schedule" phase={3} features={["Project timeline with milestones and deadlines", "Hour-by-hour event-day run-of-show", "Add, edit, drag and delete items"]} />
    </>
  );
}
