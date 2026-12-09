"use server";

/**
 * Admin: semesters and promotion. Flag only (mock records), every call checks requireAdmin().
 * Students, payments and dues are read from the real Strapi data (server token); fee progress
 * and "due" are always recomputed here, never taken from the browser.
 */
import { requireAdmin } from "@/lib/auth/guards";
import { adminReadToken } from "@/lib/auth/admin-token";
import { NEW_FEATURES_ENABLED } from "@/lib/config/features";
import {
  feeProgressFrom,
  feeState,
  isDue,
  lagosToday,
  newRecord,
  canUndo,
  promote,
  sessionAt,
  setSemester,
  undoLatest,
  SEMESTERS,
  validateSession,
  validateSettings,
  type FeeProgress,
  type SemesterDates,
  type SemesterSettings,
  type Sessions,
  type StudentSemester,
} from "@/lib/semester/semesters";
import { fetchPaginatedEnrollments, type EnrolleeData } from "@/lib/services/enrollment.service";
import { fetchAllPaymentDues } from "@/lib/services/payment-due.service";
import { fetchAllPayments } from "@/lib/services/payment.service";
import {
  deleteSession,
  fetchSemesterRecords,
  fetchSemesterSettings,
  fetchSessions,
  saveSemesterRecords,
  saveSemesterSettings,
  saveSession,
  setCurrentSession,
} from "@/lib/services/semester.service";

type Result<T> = { ok: true; data: T } | { ok: false; message: string };
const OFF = "This feature isn't available yet.";
const UNREACHABLE = "We couldn't reach the server. Check your connection and try again.";

async function guard() {
  if (!NEW_FEATURES_ENABLED) return { ok: false as const, message: OFF };
  return requireAdmin();
}

export type SemesterRow = {
  userId: number;
  enrollmentDocumentId: string;
  name: string;
  email: string;
  batchName: string | null;
  record: StudentSemester;
  /** true when no record is stored yet (Semester 1 from the enrolment date). */
  derived: boolean;
  due: boolean;
  fee: FeeProgress;
};

async function allEnrollments(token: string): Promise<EnrolleeData[]> {
  const out: EnrolleeData[] = [];
  for (let page = 1; page <= 50; page++) {
    const r = await fetchPaginatedEnrollments(token, { page, pageSize: 100 });
    out.push(...r.data);
    if (page >= r.pagination.pageCount) break;
  }
  return out;
}

async function loadAll(token: string) {
  const [sessions, settings, records, enrollments, dues, payments] = await Promise.all([
    fetchSessions(token),
    fetchSemesterSettings(token),
    fetchSemesterRecords(token),
    allEnrollments(token),
    fetchAllPaymentDues(token),
    fetchAllPayments(token),
  ]);
  const byEnr = <T extends { enrollmentDocumentId: string }>(list: T[]) => {
    const m = new Map<string, T[]>();
    for (const x of list) m.set(x.enrollmentDocumentId, [...(m.get(x.enrollmentDocumentId) ?? []), x]);
    return m;
  };
  const duesBy = byEnr(dues);
  const paysBy = byEnr(payments);
  const today = lagosToday();
  const rows: SemesterRow[] = [];
  for (const e of enrollments) {
    const userId = e.user?.id;
    if (!userId) continue;
    const stored = records.get(userId);
    // Enrolled (paid) students, plus anyone given a semester already (e.g. added at the office)
    if (!e.isPaymentDone && !stored) continue;
    const record = stored ?? newRecord(userId, e.createdAt || new Date().toISOString(), sessions);
    rows.push({
      userId,
      enrollmentDocumentId: e.documentId,
      name: [e.firstName, e.lastName].filter(Boolean).join(" ").trim() || e.user?.email || "Student",
      email: e.user?.email ?? "",
      batchName: e.batchName ?? null,
      record,
      derived: !stored,
      due: isDue(record, sessions, settings, today),
      fee: feeProgressFrom(duesBy.get(e.documentId) ?? [], paysBy.get(e.documentId) ?? []),
    });
  }
  rows.sort((a, b) => Number(b.due) - Number(a.due) || a.name.localeCompare(b.name));
  return { sessions, settings, rows, today };
}

export async function adminSemestersAction(): Promise<Result<{ sessions: Sessions; settings: SemesterSettings; rows: SemesterRow[]; today: string }>> {
  const g = await guard();
  if (!g.ok) return g;
  try {
    return { ok: true, data: await loadAll(adminReadToken(g.token)) };
  } catch (error) {
    console.error("[semesters] load", error);
    return { ok: false, message: UNREACHABLE };
  }
}

/** Sidebar badge: students whose semester has ended and who haven't been moved yet. */
export async function adminSemestersDueCountAction(): Promise<number> {
  const g = await guard();
  if (!g.ok) return 0;
  try {
    return (await loadAll(adminReadToken(g.token))).rows.filter((r) => r.due).length;
  } catch {
    return 0;
  }
}

export type PromoteSummary = { promoted: number; completed: number; heldOwing: number; alreadyDone: number; names: string[] };

export async function adminPromoteStudentsAction(input: { userIds: unknown; holdOwing: unknown; note: unknown }): Promise<Result<PromoteSummary>> {
  const g = await guard();
  if (!g.ok) return g;
  const ids = Array.isArray(input?.userIds) ? [...new Set(input.userIds.filter((x): x is number => typeof x === "number" && Number.isInteger(x) && x > 0))] : [];
  if (!ids.length) return { ok: false, message: "Choose at least one student to promote." };
  if (ids.length > 2000) return { ok: false, message: "Promote at most 2,000 students at a time." };
  const note = typeof input.note === "string" ? input.note.replace(/\s+/g, " ").trim().slice(0, 120) : "";
  const token = adminReadToken(g.token);

  let data: Awaited<ReturnType<typeof loadAll>>;
  try {
    data = await loadAll(token);
  } catch (error) {
    console.error("[semesters] promote load", error);
    return { ok: false, message: UNREACHABLE };
  }
  if (data.settings.requireNote && !note) return { ok: false, message: "Add a note for this promotion (required in Academic settings)." };

  const session = sessionAt(data.sessions, data.today);
  const now = new Date().toISOString();
  const byId = new Map(data.rows.map((r) => [r.userId, r]));
  const out: StudentSemester[] = [];
  const summary: PromoteSummary = { promoted: 0, completed: 0, heldOwing: 0, alreadyDone: 0, names: [] };
  for (const id of ids) {
    const row = byId.get(id);
    if (!row) continue;
    if (row.record.status === "completed") {
      summary.alreadyDone++;
      continue;
    }
    if (input.holdOwing === true && !feeState(row.fee, row.record).cleared) {
      summary.heldOwing++;
      continue;
    }
    const next = promote(row.record, g.user.username, note, data.settings.notify, session, now);
    out.push(next);
    summary.promoted++;
    if (next.status === "completed") summary.completed++;
    if (summary.names.length < 3) summary.names.push(row.name);
  }
  if (!out.length) {
    return {
      ok: false,
      message: summary.heldOwing ? "Everyone selected still owes fees for the next semester, so no one was promoted." : "These students have already completed the programme.",
    };
  }
  await saveSemesterRecords(token, out);
  return { ok: true, data: summary };
}

export async function adminUndoSemesterMoveAction(userId: unknown): Promise<Result<StudentSemester>> {
  const g = await guard();
  if (!g.ok) return g;
  if (typeof userId !== "number" || !Number.isInteger(userId)) return { ok: false, message: "We couldn't find that student." };
  const token = adminReadToken(g.token);
  const [records, sessions] = await Promise.all([fetchSemesterRecords(token), fetchSessions(token)]);
  const r = records.get(userId);
  if (!r || !r.history.length) return { ok: false, message: "There's nothing to undo for this student." };
  if (!canUndo(r)) return { ok: false, message: "The starting semester can't be undone. Use Set semester to correct it." };
  const prev = undoLatest(r, sessions);
  if (!prev) return { ok: false, message: "There's nothing to undo for this student." };
  await saveSemesterRecords(token, [prev]);
  return { ok: true, data: prev };
}

/** Admin correction of a student's semester (e.g. a wrong starting semester). Note always required. */
export async function adminSetSemesterAction(input: { userId: unknown; semester: unknown; note: unknown }): Promise<Result<StudentSemester>> {
  const g = await guard();
  if (!g.ok) return g;
  const userId = input?.userId;
  const to = input?.semester;
  const note = typeof input?.note === "string" ? input.note.replace(/\s+/g, " ").trim().slice(0, 120) : "";
  if (typeof userId !== "number" || !Number.isInteger(userId)) return { ok: false, message: "We couldn't find that student." };
  if (typeof to !== "number" || !Number.isInteger(to) || to < 1 || to > SEMESTERS) return { ok: false, message: `Choose a semester between 1 and ${SEMESTERS}.` };
  if (!note) return { ok: false, message: "Add a note explaining the change." };
  const token = adminReadToken(g.token);
  let data: Awaited<ReturnType<typeof loadAll>>;
  try {
    data = await loadAll(token);
  } catch (error) {
    console.error("[semesters] set load", error);
    return { ok: false, message: UNREACHABLE };
  }
  const row = data.rows.find((r) => r.userId === userId);
  if (!row) return { ok: false, message: "We couldn't find that student." };
  if (row.record.status === "active" && row.record.semester === to) return { ok: false, message: `${row.name} is already in Semester ${to}.` };
  const next = setSemester(row.record, to, g.user.username, note, sessionAt(data.sessions, data.today));
  await saveSemesterRecords(token, [next]);
  return { ok: true, data: next };
}

/* ---------- Sessions and settings ---------- */

export async function adminSaveSessionAction(input: { key: unknown; semesters: unknown; makeCurrent: unknown; originalKey?: unknown }): Promise<Result<Sessions>> {
  const g = await guard();
  if (!g.ok) return g;
  const key = typeof input?.key === "string" ? input.key.trim() : "";
  const semesters = (Array.isArray(input?.semesters) ? input.semesters : []).map((s) => ({
    start: typeof (s as SemesterDates)?.start === "string" ? (s as SemesterDates).start : "",
    end: typeof (s as SemesterDates)?.end === "string" ? (s as SemesterDates).end : "",
  }));
  const invalid = validateSession(key, semesters);
  if (invalid) return { ok: false, message: invalid };
  const token = adminReadToken(g.token);
  const current = await fetchSessions(token);
  const original = typeof input.originalKey === "string" ? input.originalKey : null;
  if (key !== original && current.list.some((s) => s.key === key)) return { ok: false, message: `The ${key} session already exists. Edit it instead.` };
  if (original && original !== key) await deleteSession(token, original);
  const saved = await saveSession(token, { key, semesters }, input.makeCurrent === true || current.current === original);
  return { ok: true, data: saved };
}

export async function adminDeleteSessionAction(key: unknown): Promise<Result<Sessions>> {
  const g = await guard();
  if (!g.ok) return g;
  const token = adminReadToken(g.token);
  const s = await fetchSessions(token);
  if (typeof key !== "string" || !s.list.some((x) => x.key === key)) return { ok: false, message: "That session no longer exists." };
  if (s.current === key) return { ok: false, message: "You can't delete the current session. Make another one current first." };
  if (s.list.length <= 1) return { ok: false, message: "Keep at least one session." };
  return { ok: true, data: await deleteSession(token, key) };
}

export async function adminSetCurrentSessionAction(key: unknown): Promise<Result<Sessions>> {
  const g = await guard();
  if (!g.ok) return g;
  const token = adminReadToken(g.token);
  const s = await fetchSessions(token);
  if (typeof key !== "string" || !s.list.some((x) => x.key === key)) return { ok: false, message: "That session no longer exists." };
  return { ok: true, data: await setCurrentSession(token, key) };
}

export async function adminGetSemesterSettingsAction(): Promise<Result<{ settings: SemesterSettings; sessions: Sessions }>> {
  const g = await guard();
  if (!g.ok) return g;
  const token = adminReadToken(g.token);
  const [settings, sessions] = await Promise.all([fetchSemesterSettings(token), fetchSessions(token)]);
  return { ok: true, data: { settings, sessions } };
}

export async function adminSaveSemesterSettingsAction(input: unknown): Promise<Result<SemesterSettings>> {
  const g = await guard();
  if (!g.ok) return g;
  const r = (input ?? {}) as Partial<SemesterSettings>;
  const value: SemesterSettings = {
    lengthMonths: Number(r.lengthMonths),
    graceDays: Number(r.graceDays),
    holdUntilPaid: r.holdUntilPaid === true,
    requireNote: r.requireNote === true,
    showToStudents: r.showToStudents === true,
    notify: r.notify === true,
  };
  const invalid = validateSettings(value);
  if (invalid) return { ok: false, message: invalid };
  return { ok: true, data: await saveSemesterSettings(adminReadToken(g.token), value) };
}
