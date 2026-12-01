import { notesPlainText } from "./minutes-shared";
import { formatDate, formatDateLong, hhmm } from "./schedule";
import { memberName } from "./tasks";
import type { Meeting, MeetingAttendee, MeetingItem, TeamMember } from "./types";

export function meetingTimeLabel(m: Pick<Meeting, "start_time" | "end_time">) {
  if (!m.start_time) return "";
  return m.end_time ? `${hhmm(m.start_time)}–${hhmm(m.end_time)}` : hhmm(m.start_time);
}

/** Plain-text minutes, ready to paste into WhatsApp, email or a document. */
export function minutesAsText(meeting: Meeting, items: MeetingItem[], attendees: MeetingAttendee[], members: TeamMember[]) {
  const byId = new Map(members.map((m) => [m.id, m]));
  const name = (id: string | null) => (id && byId.get(id) ? memberName(byId.get(id)!) : null);
  const of = (kind: MeetingItem["kind"]) => items.filter((i) => i.kind === kind).sort((a, b) => a.position - b.position);

  const lines: string[] = [`${meeting.title}`, [formatDateLong(meeting.meeting_date), meetingTimeLabel(meeting), meeting.location].filter(Boolean).join(" · ")];

  const present = attendees.filter((a) => a.present).map((a) => name(a.member_id)).filter(Boolean);
  const absent = attendees.filter((a) => !a.present).map((a) => name(a.member_id)).filter(Boolean);
  if (present.length) lines.push("", `Present: ${present.join(", ")}`);
  if (absent.length) lines.push(`Invited: ${absent.join(", ")}`);

  const agenda = of("agenda");
  if (agenda.length) {
    lines.push("", "AGENDA");
    agenda.forEach((a, i) => lines.push(`${i + 1}. ${a.title}${a.duration_minutes ? ` (${a.duration_minutes} min)` : ""}`));
  }
  const minutes = notesPlainText(meeting.notes, meeting.notes_format);
  if (minutes) lines.push("", "MINUTES", minutes);

  const decisions = of("decision");
  if (decisions.length) {
    lines.push("", "DECISIONS");
    decisions.forEach((d) => lines.push(`- ${d.title}`));
  }
  const actions = of("action");
  if (actions.length) {
    lines.push("", "ACTION ITEMS");
    actions.forEach((a) => {
      const extra = [name(a.assignee_id), a.due_date ? `due ${formatDate(a.due_date)}` : null].filter(Boolean).join(", ");
      lines.push(`- ${a.title}${extra ? ` (${extra})` : ""}`);
    });
  }
  return lines.join("\n");
}
