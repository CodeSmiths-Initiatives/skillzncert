/**
 * Semesters and promotion: sessions of four semesters, each student's current semester, and how
 * their plan's instalments cover semesters. Shared by the admin page, the student card and the
 * server actions. Dates are YYYY-MM-DD in Lagos time.
 */

export const SEMESTERS = 4;

export type SemesterDates = { start: string; end: string };
export type Session = { key: string; semesters: SemesterDates[] };
export type Sessions = { current: string; list: Session[] };

export type SemesterSettings = {
  /** Months per semester, used to prefill a new session's dates. */
  lengthMonths: number;
  /** Days after a semester ends before students show as due. */
  graceDays: number;
  /** Promotion dialogs hold back students who owe fees by default. */
  holdUntilPaid: boolean;
  requireNote: boolean;
  showToStudents: boolean;
  /** Recorded on each move; real messages need the backend (BACKEND_TODO.md). */
  notify: boolean;
};

export const DEFAULT_SETTINGS: SemesterSettings = {
  lengthMonths: 3,
  graceDays: 0,
  holdUntilPaid: true,
  requireNote: false,
  showToStudents: true,
  notify: true,
};

export type SemesterMove = {
  /** A semester number, or "completed" (only for a "set" from a completed student). */
  from: number | "completed";
  /** A semester number, or "completed". */
  to: number | "completed";
  /**
   * start: the starting placement (Add enrollee, transfers) — never undoable;
   * promote: moved up one; set: an admin correction ("Set semester"), note required.
   */
  kind: "start" | "promote" | "set";
  date: string;
  by: string;
  note: string;
  notified: boolean;
};

export type StudentSemester = {
  userId: number;
  semester: number;
  status: "active" | "completed";
  /** When they entered their current semester (or enrolled). */
  since: string;
  session: string;
  completedAt: string | null;
  /** When they enrolled (start of Semester 1, or the transfer date). */
  enrolledAt: string;
  history: SemesterMove[];
};

export type FeeProgress = { planName: string; parts: number; paid: number } | null;

/* ---------- Dates ---------- */

export function lagosToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const KEY = /^(\d{4})\/(\d{4})$/;

function addMonths(ymd: string, months: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + months, d));
  return t.toISOString().slice(0, 10);
}
function addDays(ymd: string, days: number): string {
  const t = new Date(`${ymd}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + days);
  return t.toISOString().slice(0, 10);
}

/** Four back-to-back semesters of `lengthMonths`, starting on `start`. */
export function defaultSemesters(start: string, lengthMonths: number): SemesterDates[] {
  return Array.from({ length: SEMESTERS }, (_, i) => {
    const s = addMonths(start, i * lengthMonths);
    return { start: s, end: addDays(addMonths(start, (i + 1) * lengthMonths), -1) };
  });
}

export function formatDate(ymd: string, withYear = true): string {
  return new Date(`${ymd}T12:00:00+01:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "Africa/Lagos",
  });
}

export type CalendarEntry = { session: string; n: number; start: string; end: string };

export function calendar(sessions: Sessions): CalendarEntry[] {
  return [...sessions.list]
    .sort((a, b) => a.key.localeCompare(b.key))
    .flatMap((s) => s.semesters.map((x, i) => ({ session: s.key, n: i + 1, start: x.start, end: x.end })));
}

export type Now =
  | { state: "running"; entry: CalendarEntry }
  | { state: "break"; next: CalendarEntry; prev: CalendarEntry }
  | { state: "upcoming"; next: CalendarEntry }
  | { state: "ended"; prev: CalendarEntry | null };

/** Where the calendar is today: a running semester, or the gap around one. */
export function semesterNow(sessions: Sessions, today = lagosToday()): Now {
  const cal = calendar(sessions);
  const running = cal.find((x) => x.start <= today && today <= x.end);
  if (running) return { state: "running", entry: running };
  const next = cal.find((x) => x.start > today);
  const prev = [...cal].reverse().find((x) => x.end < today) ?? null;
  if (next && prev) return { state: "break", next, prev };
  if (next) return { state: "upcoming", next };
  return { state: "ended", prev };
}

/** The session a date falls in (or the next one, or the last). */
export function sessionAt(sessions: Sessions, ymd: string): string {
  const cal = calendar(sessions);
  const x = cal.find((s) => s.start <= ymd && ymd <= s.end) ?? cal.find((s) => s.start > ymd) ?? cal[cal.length - 1];
  return x?.session ?? sessions.current;
}

/** Semester ends (plus grace days) that have passed since the student last moved. */
export function endsSince(sessions: Sessions, sinceIso: string, graceDays: number, today = lagosToday()): CalendarEntry[] {
  const since = sinceIso.slice(0, 10);
  return calendar(sessions).filter((x) => x.end >= since && addDays(x.end, graceDays) < today);
}

export function isDue(r: StudentSemester, sessions: Sessions, settings: SemesterSettings, today = lagosToday()): boolean {
  return r.status !== "completed" && endsSince(sessions, r.since, settings.graceDays, today).length > 0;
}

export function semesterLabel(r: Pick<StudentSemester, "status" | "semester">): string {
  return r.status === "completed" ? "Completed" : `Semester ${r.semester}`;
}

/* ---------- Fees ---------- */

type DueLike = { status: string; totalInstallments?: number; planName?: string };
type PaymentLike = { planName?: string };

/** Plan progress from a student's real dues and payments (instalments paid of the plan's total). */
export function feeProgressFrom(dues: DueLike[], payments: PaymentLike[]): FeeProgress {
  const live = dues.filter((d) => d.status !== "cancelled");
  if (live.length) {
    const parts = Math.max(...live.map((d) => d.totalInstallments || 1));
    const open = live.filter((d) => d.status === "pending" || d.status === "overdue").length;
    return { planName: live[0].planName || "Plan", parts, paid: Math.max(0, parts - open) };
  }
  // No dues: a one-time plan (or nothing paid yet)
  if (payments.length) return { planName: payments[0].planName || "Plan", parts: 1, paid: 1 };
  return null;
}

/** Instalments needed to cover semesters 1..s: ceil(s × parts / 4). Gold 1, Silver 1 per 2, Bronze 1 per semester. */
export function instalmentsNeeded(s: number, parts: number): number {
  return Math.min(parts, Math.ceil((Math.min(s, SEMESTERS) * parts) / SEMESTERS));
}

/** Which semesters instalment k (1-based) pays for. */
export function instalmentCovers(k: number, parts: number): string {
  const a = Math.floor(((k - 1) * SEMESTERS) / parts) + 1;
  const b = Math.floor((k * SEMESTERS) / parts);
  return a === b ? `Semester ${a}` : `Semesters ${a}–${b}`;
}

export type FeeState =
  | { none: true; owesNow: true; cleared: false; label: string }
  | { none: false; planName: string; parts: number; paid: number; owesNow: boolean; cleared: boolean; nextInstalment: number; label: string; tone: "ok" | "warn" | "bad" };

/**
 * owesNow: an instalment for the current semester is unpaid.
 * cleared: the next semester (or, in the final one, the whole plan) is paid for — safe to promote.
 */
export function feeState(fee: FeeProgress, r: Pick<StudentSemester, "status" | "semester">): FeeState {
  if (!fee) return { none: true, owesNow: true, cleared: false, label: "No plan yet" };
  const cur = r.status === "completed" ? SEMESTERS : r.semester;
  const owesNow = fee.paid < instalmentsNeeded(cur, fee.parts);
  const cleared = r.status === "completed" || cur >= SEMESTERS ? fee.paid >= fee.parts : fee.paid >= instalmentsNeeded(cur + 1, fee.parts);
  const next = fee.paid + 1;
  const label =
    fee.paid >= fee.parts ? "Fully paid" : owesNow ? `Instalment ${next} overdue` : cleared ? "Next semester paid" : `Instalment ${next} due`;
  return { none: false, ...fee, owesNow, cleared, nextInstalment: next, label, tone: fee.paid >= fee.parts || (cleared && !owesNow) ? "ok" : owesNow ? "bad" : "warn" };
}

/* ---------- Moves ---------- */

export function newRecord(userId: number, enrolledAtIso: string, sessions: Sessions, startSemester = 1, by = "Admin"): StudentSemester {
  const sem = Math.min(SEMESTERS, Math.max(1, Math.floor(startSemester)));
  return {
    userId,
    semester: sem,
    status: "active",
    since: enrolledAtIso,
    session: sessionAt(sessions, enrolledAtIso.slice(0, 10)),
    completedAt: null,
    enrolledAt: enrolledAtIso,
    history:
      sem > 1
        ? [{ from: 1, to: sem, kind: "start", date: enrolledAtIso, by, note: "Joined as a transfer student", notified: false }]
        : [],
  };
}

/** One step up; Semester 4 → completed. */
export function promote(r: StudentSemester, by: string, note: string, notify: boolean, session: string, nowIso = new Date().toISOString()): StudentSemester {
  const from = r.semester;
  const done = from >= SEMESTERS;
  return {
    ...r,
    semester: done ? SEMESTERS : from + 1,
    status: done ? "completed" : "active",
    completedAt: done ? nowIso : null,
    since: nowIso,
    session,
    history: [...r.history, { from, to: done ? "completed" : from + 1, kind: "promote", date: nowIso, by, note, notified: notify }],
  };
}

/** The latest move can be undone unless it's the starting placement. */
export function canUndo(r: Pick<StudentSemester, "history">): boolean {
  const last = r.history[r.history.length - 1];
  return !!last && last.kind !== "start";
}

/** Undo the latest move only (never the starting placement): back to where it was, with the previous "since". */
export function undoLatest(r: StudentSemester, sessions: Sessions): StudentSemester | null {
  if (!canUndo(r)) return null;
  const last = r.history[r.history.length - 1];
  const history = r.history.slice(0, -1);
  const prevMove = history[history.length - 1];
  const since = prevMove ? prevMove.date : r.enrolledAt;
  const wasCompleted = last.from === "completed";
  return {
    ...r,
    semester: wasCompleted ? SEMESTERS : (last.from as number),
    status: wasCompleted ? "completed" : "active",
    completedAt: wasCompleted ? (prevMove?.date ?? since) : null,
    since,
    session: sessionAt(sessions, since.slice(0, 10)),
    history,
  };
}

/** Admin correction: put the student in semester `to` (1–4). Recorded as a "set", not a promotion. */
export function setSemester(r: StudentSemester, to: number, by: string, note: string, session: string, nowIso = new Date().toISOString()): StudentSemester {
  const from: number | "completed" = r.status === "completed" ? "completed" : r.semester;
  return {
    ...r,
    semester: to,
    status: "active",
    completedAt: null,
    since: nowIso,
    session,
    history: [...r.history, { from, to, kind: "set", date: nowIso, by, note, notified: false }],
  };
}

export function moveLabel(h: SemesterMove): string {
  if (h.kind === "start") return `Started in Semester ${h.to}`;
  if (h.kind === "set") return `Semester set to ${h.to === "completed" ? "Completed" : h.to} (was ${h.from === "completed" ? "Completed" : `Semester ${h.from}`})`;
  return h.to === "completed" ? "Completed the programme" : `Promoted to Semester ${h.to}`;
}

/* ---------- Validation ---------- */

export function validateSession(key: string, semesters: SemesterDates[]): string | null {
  const m = KEY.exec(key.trim());
  if (!m || Number(m[2]) !== Number(m[1]) + 1) return "Name the session like 2026/2027 (two consecutive years).";
  if (!Array.isArray(semesters) || semesters.length !== SEMESTERS) return "Enter dates for all four semesters.";
  for (let i = 0; i < SEMESTERS; i++) {
    const s = semesters[i];
    if (!s || !YMD.test(s.start) || !YMD.test(s.end)) return `Enter a start and end date for Semester ${i + 1}.`;
    if (s.end <= s.start) return `Semester ${i + 1} must end after it starts.`;
    if (i > 0 && s.start <= semesters[i - 1].end) return `Semester ${i + 1} must start after Semester ${i} ends.`;
  }
  return null;
}

export function validateSettings(s: SemesterSettings): string | null {
  if (![3, 4, 6].includes(s.lengthMonths)) return "Choose a semester length of 3, 4 or 6 months.";
  if (!Number.isInteger(s.graceDays) || s.graceDays < 0 || s.graceDays > 60) return "Grace days must be between 0 and 60.";
  return null;
}
