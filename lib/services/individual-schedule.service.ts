import "server-only";
import type { IndividualSchedule } from "@/lib/schedule/individual";
import { isNotFound, strapi, strapiAll } from "./strapi";

/**
 * Personal class schedules in Strapi (/api/individual-schedules), one per student.
 * Staff save many at once (/bulk, in one transaction); students read only their own.
 * Call with the admin's own login for the admin side (the server token doesn't cover these).
 */
type Row = Omit<IndividualSchedule, "userId" | "updatedAt" | "updatedBy"> & {
  documentId: string;
  updatedAt: string;
  /** Stored as setBy: updatedBy is a Strapi field */
  setBy?: string | null;
  user?: { id: number } | null;
};

const view = (r: Row, userId?: number): IndividualSchedule => ({
  userId: r.user?.id ?? userId ?? 0,
  enrollmentDocumentId: r.enrollmentDocumentId ?? "",
  studentName: r.studentName ?? "",
  email: r.email ?? "",
  batchName: r.batchName ?? null,
  days: r.days,
  from: r.from ?? null,
  until: r.until ?? null,
  reason: r.reason ?? "",
  baseTimetable: r.baseTimetable ?? null,
  groupLabel: r.groupLabel ?? null,
  updatedAt: r.updatedAt,
  updatedBy: r.setBy ?? "",
});

export async function fetchIndividualSchedules(token: string): Promise<IndividualSchedule[]> {
  return (await strapiAll<Row>(token, "/individual-schedules")).map((r) => view(r));
}

export async function fetchMyIndividualSchedule(token: string, userId: number): Promise<IndividualSchedule | null> {
  const rows = await strapiAll<Row>(token, "/individual-schedules");
  return rows[0] ? view(rows[0], userId) : null;
}

/** Creates or replaces each student's schedule, all in one go. */
export async function saveIndividualSchedules(token: string, schedules: IndividualSchedule[]): Promise<IndividualSchedule[]> {
  const json = await strapi<{ data: Row[] }>(token, "/individual-schedules/bulk", { method: "POST", body: { data: { schedules } } });
  return (json.data ?? []).map((r) => view(r));
}

export async function removeIndividualSchedule(token: string, userId: number): Promise<boolean> {
  const rows = await strapiAll<Row>(token, "/individual-schedules", { "filters[user][id][$eq]": userId });
  if (!rows.length) return false;
  try {
    for (const r of rows) await strapi(token, `/individual-schedules/${encodeURIComponent(r.documentId)}`, { method: "DELETE" });
    return true;
  } catch (error) {
    if (isNotFound(error)) return false;
    throw error;
  }
}
