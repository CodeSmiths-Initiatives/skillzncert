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
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

/** A personal schedule's period: classes start on or after `from` and stop after `until` (YYYY-MM-DD, Lagos). */
export type CalendarPeriod = { from?: string | null; until?: string | null };

/** First class date for a weekday, on or after today and `from`. */
function firstOn(dayIndex: number, from?: string | null): Date {
  const now = new Date();
  const start = from ? new Date(`${from}T12:00:00`) : now;
  const base = start > now ? start : now;
  const first = new Date(base);
  first.setDate(base.getDate() + ((dayIndex - base.getDay() + 7) % 7));
  return first;
}

function ymdOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** COUNT for an open run, UNTIL (end of that day in Lagos, as UTC) when the period has an end. */
function recurrence(byday: string, weeks: number, until?: string | null): string {
  return until ? `RRULE:FREQ=WEEKLY;BYDAY=${byday};UNTIL=${until.replace(/-/g, "")}T225959Z` : `RRULE:FREQ=WEEKLY;BYDAY=${byday};COUNT=${weeks}`;
}

export function buildScheduleIcs(opts: {
  title: string;
  schedule: DaySchedule[];
  weeks?: number;
  dues?: { date: string; label: string }[];
  period?: CalendarPeriod;
  /** Per-day note added to the title, e.g. "In person". */
  modes?: Partial<Record<string, string>>;
}): string {
  const weeks = opts.weeks ?? 12;
  const now = new Date();
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Skillz'n'Cert//Student Portal//EN", "CALSCALE:GREGORIAN"];

  for (const day of opts.schedule) {
    if (day.isHoliday || !day.startTime || !day.endTime) continue;
    const first = firstOn(DAY_INDEX[day.day], opts.period?.from);
    if (opts.period?.until && ymdOf(first) > opts.period.until) continue;
    const [sh, sm] = to24(day.startTime);
    const [eh, em] = to24(day.endTime);
    lines.push(
      "BEGIN:VEVENT",
      `UID:snc-class-${day.day}-${stamp(now)}@skillzncert`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${lagosToUtc(first, sh, sm)}`,
      `DTEND:${lagosToUtc(first, eh, em)}`,
      recurrence(BYDAY[day.day], weeks, opts.period?.until),
      `SUMMARY:${escapeText(opts.modes?.[day.day] ? `${opts.title} · ${opts.modes[day.day]}` : opts.title)}`,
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

const DAY_NAMES: Record<string, string> = {
  monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday", thursday: "Thursday", friday: "Friday", saturday: "Saturday", sunday: "Sunday",
};

function lagosLocal(date: Date, h: number, m: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(h)}${pad(m)}00`;
}

function timeLabel(t: TimeSlot): string {
  return `${t.hour}:${String(t.minute).padStart(2, "0")} ${t.period}`;
}

/**
 * One Google Calendar "add event" link per class day: a weekly recurring event (same run as
 * the .ics, `weeks` occurrences) with the batch's start/end times in Africa/Lagos.
 */
export function googleCalendarLinks(opts: {
  title: string;
  schedule: DaySchedule[];
  weeks?: number;
  period?: CalendarPeriod;
  modes?: Partial<Record<string, string>>;
}): { day: string; label: string; url: string }[] {
  const weeks = opts.weeks ?? 12;
  return opts.schedule
    .filter((day) => !day.isHoliday && day.startTime && day.endTime)
    .filter((day) => !opts.period?.until || ymdOf(firstOn(DAY_INDEX[day.day], opts.period.from)) <= opts.period.until)
    .map((day) => {
      const first = firstOn(DAY_INDEX[day.day], opts.period?.from);
      const mode = opts.modes?.[day.day];
      const [sh, sm] = to24(day.startTime!);
      const [eh, em] = to24(day.endTime!);
      const params = new URLSearchParams({
        action: "TEMPLATE",
        text: mode ? `${opts.title} · ${mode}` : opts.title,
        dates: `${lagosLocal(first, sh, sm)}/${lagosLocal(first, eh, em)}`,
        ctz: "Africa/Lagos",
        recur: recurrence(BYDAY[day.day], weeks, opts.period?.until),
      });
      return {
        day: day.day,
        label: `${DAY_NAMES[day.day]} · ${timeLabel(day.startTime!)} – ${timeLabel(day.endTime!)}${mode ? ` · ${mode}` : ""}`,
        url: `https://calendar.google.com/calendar/render?${params.toString()}`,
      };
    });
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
