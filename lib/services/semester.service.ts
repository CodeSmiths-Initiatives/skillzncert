import "server-only";
import {
  DEFAULT_SETTINGS,
  type SemesterSettings,
  type Session,
  type Sessions,
  type StudentSemester,
} from "@/lib/semester/semesters";
import { isNotFound, strapi, strapiAll } from "./strapi";

/**
 * Semesters in Strapi: academic sessions (/api/academic-sessions, one current), the academic
 * settings (/api/academic-setting) and one semester record per student (/api/semester-records,
 * saved in bulk). Admin calls use the admin's own login (the server token doesn't cover these).
 */
type SessionRow = { documentId: string; key: string; semesters: Session["semesters"]; isCurrent?: boolean | null };
type RecordRow = Omit<StudentSemester, "userId"> & { documentId: string; user?: { id: number } | null };

function toSessions(rows: SessionRow[]): Sessions {
  const list = [...rows].sort((a, b) => a.key.localeCompare(b.key)).map((r) => ({ key: r.key, semesters: r.semesters }));
  const current = rows.find((r) => r.isCurrent)?.key ?? list.at(-1)?.key ?? "";
  return { current, list };
}

const toRecord = (r: RecordRow, userId?: number): StudentSemester => ({
  userId: r.user?.id ?? userId ?? 0,
  semester: r.semester,
  status: r.status,
  since: r.since,
  session: r.session ?? "",
  completedAt: r.completedAt ?? null,
  enrolledAt: r.enrolledAt,
  history: r.history ?? [],
});

export async function fetchSessions(token: string): Promise<Sessions> {
  return toSessions(await strapiAll<SessionRow>(token, "/academic-sessions", { sort: "key:asc" }));
}

export async function saveSession(token: string, session: Session, makeCurrent: boolean): Promise<Sessions> {
  const json = await strapi<{ data: SessionRow[] }>(token, "/academic-sessions/save", {
    method: "POST",
    body: { data: { key: session.key, semesters: session.semesters, makeCurrent } },
  });
  return toSessions(json.data);
}

export async function deleteSession(token: string, key: string): Promise<Sessions> {
  const rows = await strapiAll<SessionRow>(token, "/academic-sessions", { "filters[key][$eq]": key });
  if (!rows[0]) return fetchSessions(token);
  await strapi(token, `/academic-sessions/${encodeURIComponent(rows[0].documentId)}`, { method: "DELETE" });
  return fetchSessions(token);
}

export async function setCurrentSession(token: string, key: string): Promise<Sessions> {
  const json = await strapi<{ data: SessionRow[] }>(token, "/academic-sessions/current", { method: "POST", body: { data: { key } } });
  return toSessions(json.data);
}

export async function fetchSemesterSettings(token: string): Promise<SemesterSettings> {
  try {
    const json = await strapi<{ data: Partial<SemesterSettings> | null }>(token, "/academic-setting");
    const s = json?.data ?? {};
    return {
      lengthMonths: s.lengthMonths ?? DEFAULT_SETTINGS.lengthMonths,
      graceDays: s.graceDays ?? DEFAULT_SETTINGS.graceDays,
      holdUntilPaid: s.holdUntilPaid ?? DEFAULT_SETTINGS.holdUntilPaid,
      requireNote: s.requireNote ?? DEFAULT_SETTINGS.requireNote,
      showToStudents: s.showToStudents ?? DEFAULT_SETTINGS.showToStudents,
      notify: s.notify ?? DEFAULT_SETTINGS.notify,
    };
  } catch (error) {
    // Never saved yet: the defaults apply
    if (isNotFound(error)) return { ...DEFAULT_SETTINGS };
    throw error;
  }
}

export async function saveSemesterSettings(token: string, value: SemesterSettings): Promise<SemesterSettings> {
  await strapi(token, "/academic-setting", { method: "PUT", body: { data: value } });
  return { ...value };
}

export async function fetchSemesterRecords(token: string): Promise<Map<number, StudentSemester>> {
  const rows = await strapiAll<RecordRow>(token, "/semester-records");
  return new Map(rows.map((r) => [r.user?.id ?? 0, toRecord(r)]));
}

export async function fetchSemesterRecord(token: string, userId: number): Promise<StudentSemester | null> {
  const rows = await strapiAll<RecordRow>(token, "/semester-records");
  return rows[0] ? toRecord(rows[0], userId) : null;
}

/** Saves every record in one go (a promotion of a whole class never half-applies). */
export async function saveSemesterRecords(token: string, list: StudentSemester[]): Promise<void> {
  if (!list.length) return;
  await strapi(token, "/semester-records/bulk", { method: "POST", body: { data: { records: list } } });
}
