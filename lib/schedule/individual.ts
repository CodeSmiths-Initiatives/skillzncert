/**
 * Individual (personal) class schedules: a timetable for one student that replaces their
 * batch timetable, optionally between two dates. Shared by the admin editor, the student's
 * Class schedule page and the calendar export. Times are Africa/Lagos, "HH:MM" 24-hour.
 */
import { DAY_LABELS, type BatchType, type DayOfWeek, type DaySchedule, type TimeSlot } from "@/lib/types/schedule.types";

export const WEEK: DayOfWeek[] = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
export type ClassModeKind = "online" | "in-person";
export const MODE_LABELS: Record<ClassModeKind, string> = { online: "Online", "in-person": "In person" };
export const REASON_MAX = 80;

export type PersonalDay = { day: DayOfWeek; off: boolean; start: string; end: string; mode: ClassModeKind };

export type IndividualSchedule = {
  userId: number;
  enrollmentDocumentId: string;
  studentName: string;
  email: string;
  batchName: string | null;
  days: PersonalDay[];
  /** YYYY-MM-DD, inclusive; null = from now */
  from: string | null;
  /** YYYY-MM-DD, inclusive; null = ongoing */
  until: string | null;
  reason: string;
  /** Which batch timetable the times were started from (for "replaces …"). */
  baseTimetable: BatchType | null;
  /** Set when saved for a whole batch, e.g. "Batch 3". */
  groupLabel: string | null;
  updatedAt: string;
  updatedBy: string;
};

export type IndividualInput = {
  days: PersonalDay[];
  from: string | null;
  until: string | null;
  reason: string;
  baseTimetable: BatchType | null;
};

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const YMD = /^\d{4}-\d{2}-\d{2}$/;

export function lagosToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function slotToHHMM(t: TimeSlot | null, fallback: string): string {
  if (!t) return fallback;
  const h = (t.hour % 12) + (t.period === "PM" ? 12 : 0);
  return `${String(h).padStart(2, "0")}:${String(t.minute).padStart(2, "0")}`;
}

export function hhmmToSlot(v: string): TimeSlot {
  const [h, m] = v.split(":").map(Number);
  return { hour: h % 12 === 0 ? 12 : h % 12, minute: m, period: h >= 12 ? "PM" : "AM" };
}

export function to12(v: string): string {
  const t = hhmmToSlot(v);
  return `${t.hour}:${String(t.minute).padStart(2, "0")} ${t.period}`;
}

/** Days from a batch timetable (or a sensible default when it isn't published). */
export function daysFromTimetable(schedule: DaySchedule[] | undefined, mode: ClassModeKind = "online"): PersonalDay[] {
  return WEEK.map((day) => {
    const d = schedule?.find((x) => x.day === day);
    const off = d ? d.isHoliday || !d.startTime || !d.endTime : day === "saturday" || day === "sunday";
    return { day, off, start: slotToHHMM(d?.startTime ?? null, "09:00"), end: slotToHHMM(d?.endTime ?? null, "12:00"), mode };
  });
}

/** Readable problems, or null. Same rules in the browser and on the server. */
export function validateIndividual(input: IndividualInput): string | null {
  if (!Array.isArray(input.days) || input.days.length !== 7 || WEEK.some((d, i) => input.days[i]?.day !== d)) return "Set the class days again and try once more.";
  const on = input.days.filter((d) => !d.off);
  if (!on.length) return "Turn on at least one class day.";
  for (const d of on) {
    if (!HHMM.test(d.start) || !HHMM.test(d.end)) return `Enter a start and end time for ${DAY_LABELS[d.day]}.`;
    if (d.end <= d.start) return `${DAY_LABELS[d.day]}: the class must end after it starts.`;
    if (!["online", "in-person"].includes(d.mode)) return `Choose online or in person for ${DAY_LABELS[d.day]}.`;
  }
  if (input.from && !YMD.test(input.from)) return "Check the start date.";
  if (input.until && !YMD.test(input.until)) return "Check the end date.";
  if (input.from && input.until && input.until < input.from) return "The end date must be on or after the start date.";
  if (input.until && input.until < lagosToday()) return "The end date is in the past. Choose a later date or leave it empty.";
  if ((input.reason ?? "").length > REASON_MAX) return `Keep the reason to ${REASON_MAX} characters.`;
  return null;
}

export type IndividualStatus = { state: "upcoming" | "active" | "ended"; label: string };

function fmt(ymd: string): string {
  return new Date(`${ymd}T12:00:00+01:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" });
}

export function individualStatus(s: Pick<IndividualSchedule, "from" | "until">, today = lagosToday()): IndividualStatus {
  if (s.from && s.from > today) return { state: "upcoming", label: `Starts ${fmt(s.from)}` };
  if (s.until && s.until < today) return { state: "ended", label: `Ended ${fmt(s.until)}` };
  return { state: "active", label: s.until ? `Until ${fmt(s.until)}` : "Ongoing" };
}

export function formatYmd(ymd: string): string {
  return fmt(ymd);
}

export function individualSummary(days: PersonalDay[]): string {
  const on = days.filter((d) => !d.off);
  if (!on.length) return "No class days";
  const same = on.every((d) => d.start === on[0].start && d.end === on[0].end);
  const names = on.map((d) => DAY_LABELS[d.day].slice(0, 3)).join(", ");
  return `${names} · ${same ? `${to12(on[0].start)} – ${to12(on[0].end)}` : "times vary by day"}`;
}

/** The personal days in the timetable format the student pages and calendar export use. */
export function toDaySchedule(days: PersonalDay[]): DaySchedule[] {
  return days.map((d) => ({
    day: d.day,
    isHoliday: d.off,
    startTime: d.off ? null : hhmmToSlot(d.start),
    endTime: d.off ? null : hhmmToSlot(d.end),
  }));
}

export function modesOf(days: PersonalDay[]): Partial<Record<DayOfWeek, string>> {
  return Object.fromEntries(days.filter((d) => !d.off).map((d) => [d.day, MODE_LABELS[d.mode]]));
}

/** Cleans browser input into a valid shape (unknown values become safe defaults). */
export function cleanInput(raw: unknown): IndividualInput {
  const r = (raw ?? {}) as Partial<IndividualInput>;
  const days = WEEK.map((day, i) => {
    const d = (Array.isArray(r.days) ? r.days[i] : null) as Partial<PersonalDay> | null;
    return {
      day,
      off: d?.off !== false,
      start: typeof d?.start === "string" ? d.start : "",
      end: typeof d?.end === "string" ? d.end : "",
      mode: d?.mode === "in-person" ? "in-person" : "online",
    } as PersonalDay;
  });
  const ymd = (v: unknown) => (typeof v === "string" && v ? v.slice(0, 10) : null);
  const base = ["morning", "noon", "evening"].includes(String(r.baseTimetable)) ? (r.baseTimetable as BatchType) : null;
  return {
    days,
    from: ymd(r.from),
    until: ymd(r.until),
    reason: typeof r.reason === "string" ? r.reason.replace(/\s+/g, " ").trim() : "",
    baseTimetable: base,
  };
}

/* ---------- This week, day by day (shared by Overview and Class schedule) ---------- */

export type ResolvedWeek = {
  /** Monday→Sunday, each day from the personal schedule when it applies on that date, else the batch. */
  schedule: DaySchedule[] | null;
  modes: Partial<Record<DayOfWeek, string>>;
  /** Days this week that come from the personal schedule. */
  personalDays: DayOfWeek[];
};

/** YYYY-MM-DD for each day of the current Monday–Sunday week, in Lagos time. */
export function weekDates(today = lagosToday()): Record<DayOfWeek, string> {
  const t = new Date(`${today}T12:00:00Z`);
  const monday = new Date(t);
  monday.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return Object.fromEntries(
    WEEK.map((day, i) => {
      const d = new Date(monday);
      d.setUTCDate(monday.getUTCDate() + i);
      return [day, d.toISOString().slice(0, 10)];
    })
  ) as Record<DayOfWeek, string>;
}

export function personalAppliesOn(s: Pick<IndividualSchedule, "from" | "until">, ymd: string): boolean {
  return (!s.from || ymd >= s.from) && (!s.until || ymd <= s.until);
}

export function resolveWeek(personal: IndividualSchedule | null, batch: DaySchedule[] | undefined, today = lagosToday()): ResolvedWeek {
  const dates = weekDates(today);
  const personalDays = personal ? WEEK.filter((d) => personalAppliesOn(personal, dates[d])) : [];
  if (!personalDays.length) return { schedule: batch ?? null, modes: {}, personalDays: [] };
  const mine = toDaySchedule(personal!.days);
  const modes = modesOf(personal!.days);
  const schedule = WEEK.map((day) =>
    personalDays.includes(day)
      ? mine.find((d) => d.day === day)!
      : batch?.find((d) => d.day === day) ?? { day, isHoliday: true, startTime: null, endTime: null }
  );
  return { schedule, modes: Object.fromEntries(personalDays.filter((d) => modes[d]).map((d) => [d, modes[d]])), personalDays };
}
