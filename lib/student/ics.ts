import type { DaySchedule, TimeSlot } from "@/lib/types/schedule.types";

/**
 * Builds an .ics calendar (RFC 5545) with the weekly classes (recurring for `weeks`)
 * and any instalment due dates. No dependency; times are in Africa/Lagos (UTC+1, no DST).
 */
const BYDAY: Record<string, string> = {
  monday: "MO", tuesday: "TU", wednesday: "WE", thursday: "TH", friday: "FR", saturday: "SA", sunday: "SU",
};
const DAY_INDEX: Record<string, number> = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };

function to24(t: TimeSlot): [number, number] {
  let h = t.hour % 12;
  if (t.period === "PM") h += 12;
  return [h, t.minute];
}

function stamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Local Lagos time → UTC string (Lagos is UTC+1 all year). */
function lagosToUtc(date: Date, h: number, m: number): string {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), h - 1, m));
  return stamp(utc);
}

function escapeText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

export function buildScheduleIcs(opts: {
  title: string;
  schedule: DaySchedule[];
  weeks?: number;
  dues?: { date: string; label: string }[];
}): string {
  const weeks = opts.weeks ?? 12;
  const now = new Date();
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Skillz'n'Cert//Student Portal//EN", "CALSCALE:GREGORIAN"];

  for (const day of opts.schedule) {
    if (day.isHoliday || !day.startTime || !day.endTime) continue;
    const first = new Date(now);
    first.setDate(now.getDate() + ((DAY_INDEX[day.day] - now.getDay() + 7) % 7));
    const [sh, sm] = to24(day.startTime);
    const [eh, em] = to24(day.endTime);
    lines.push(
      "BEGIN:VEVENT",
      `UID:snc-class-${day.day}-${stamp(now)}@skillzncert`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${lagosToUtc(first, sh, sm)}`,
      `DTEND:${lagosToUtc(first, eh, em)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${BYDAY[day.day]};COUNT=${weeks}`,
      `SUMMARY:${escapeText(opts.title)}`,
      "END:VEVENT"
    );
  }

  for (const due of opts.dues ?? []) {
    const d = new Date(due.date);
    const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:snc-due-${ymd}-${escapeText(due.label).replace(/\W/g, "")}@skillzncert`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART;VALUE=DATE:${ymd}`,
      `SUMMARY:${escapeText(due.label)}`,
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function downloadIcs(filename: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
