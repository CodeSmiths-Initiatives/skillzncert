"use server";

/**
 * Admin: individual (personal) class schedules. Flag only (mock store), every call checks
 * requireAdmin(). Students and batches are read from the real enrollments (server token);
 * the schedules themselves live in the mock service until Strapi has the content type.
 */
import { StrapiError } from "@/lib/services/strapi";
import { requireAdmin } from "@/lib/auth/guards";
import { adminReadToken } from "@/lib/auth/admin-token";
import { NEW_FEATURES_ENABLED } from "@/lib/config/features";
import { cleanInput, validateIndividual, type IndividualSchedule } from "@/lib/schedule/individual";
import { fetchPaginatedEnrollments, type EnrolleeData } from "@/lib/services/enrollment.service";
import {
  fetchIndividualSchedules,
  removeIndividualSchedule,
  saveIndividualSchedules,
} from "@/lib/services/individual-schedule.service";

type Result<T> = { ok: true; data: T } | { ok: false; message: string };
const OFF = "This feature isn't available yet.";
const UNREACHABLE = "We couldn't reach the server. Check your connection and try again.";
const DOC_ID = /^[A-Za-z0-9]{6,64}$/;
const BATCH = /^Batch \d{1,4}$/;
const MAX_STUDENTS = 200;

async function guard() {
  if (!NEW_FEATURES_ENABLED) return { ok: false as const, message: OFF };
  return requireAdmin();
}

export type BatchOption = { batchName: string; students: number };

export async function adminListIndividualSchedulesAction(): Promise<Result<{ schedules: IndividualSchedule[]; batches: BatchOption[] }>> {
  const g = await guard();
  if (!g.ok) return g;
  const token = adminReadToken(g.token);
  try {
    // Schedules are read with the admin's own login (the server token doesn't cover them)
    const [schedules, first] = await Promise.all([fetchIndividualSchedules(g.token), fetchPaginatedEnrollments(token, { pageSize: 1 })]);
    const names = Array.from({ length: first.counts.activeBatches }, (_, i) => `Batch ${i + 1}`);
    const totals = await Promise.all(names.map((b) => fetchPaginatedEnrollments(token, { batch: b, pageSize: 1 }).then((r) => r.pagination.total)));
    return {
      ok: true,
      data: {
        schedules: schedules.sort((a, b) => a.studentName.localeCompare(b.studentName)),
        batches: names.map((batchName, i) => ({ batchName, students: totals[i] })).filter((b) => b.students > 0),
      },
    };
  } catch (error) {
    console.error("[individual schedules] list", error);
    return { ok: false, message: UNREACHABLE };
  }
}

async function fetchOne(documentId: string, token: string): Promise<EnrolleeData | null> {
  const res = await fetch(`${process.env.STRAPI_URL}/api/enrollments/${encodeURIComponent(documentId)}?populate[user][fields][0]=email`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Enrollment lookup failed: ${res.status}`);
  return ((await res.json())?.data as EnrolleeData | undefined) ?? null;
}

async function batchMembers(batchName: string, token: string): Promise<EnrolleeData[]> {
  const out: EnrolleeData[] = [];
  for (let page = 1; page <= 20; page++) {
    const r = await fetchPaginatedEnrollments(token, { batch: batchName, page, pageSize: 100 });
    out.push(...r.data);
    if (page >= r.pagination.pageCount) break;
  }
  return out;
}

export type SaveTarget = { kind: "students"; enrollmentDocumentIds: string[] } | { kind: "batch"; batchName: string; skipExisting: boolean };
export type SaveSummary = { saved: number; skippedExisting: number; skippedNoAccount: number; names: string[] };

export async function adminSaveIndividualSchedulesAction(target: SaveTarget, rawInput: unknown): Promise<Result<SaveSummary>> {
  const g = await guard();
  if (!g.ok) return g;
  const input = cleanInput(rawInput);
  const invalid = validateIndividual(input);
  if (invalid) return { ok: false, message: invalid };

  const token = adminReadToken(g.token);
  let students: EnrolleeData[];
  let groupLabel: string | null = null;
  let skipExisting = false;
  try {
    if (target?.kind === "batch") {
      if (typeof target.batchName !== "string" || !BATCH.test(target.batchName)) return { ok: false, message: "Choose a batch." };
      students = await batchMembers(target.batchName, token);
      groupLabel = target.batchName;
      skipExisting = target.skipExisting === true;
      if (!students.length) return { ok: false, message: `No students are in ${target.batchName} yet.` };
    } else if (target?.kind === "students") {
      const ids = Array.isArray(target.enrollmentDocumentIds) ? [...new Set(target.enrollmentDocumentIds.filter((x) => typeof x === "string" && DOC_ID.test(x)))] : [];
      if (!ids.length) return { ok: false, message: "Choose at least one student." };
      if (ids.length > MAX_STUDENTS) return { ok: false, message: `Choose up to ${MAX_STUDENTS} students at a time.` };
      students = (await Promise.all(ids.map((id) => fetchOne(id, token)))).filter((x): x is EnrolleeData => !!x);
      if (!students.length) return { ok: false, message: "We couldn't find those students. Refresh and try again." };
    } else {
      return { ok: false, message: "Choose who this schedule is for." };
    }
  } catch (error) {
    console.error("[individual schedules] resolve", error);
    return { ok: false, message: UNREACHABLE };
  }

  let existing: Set<number>;
  try {
    existing = new Set((await fetchIndividualSchedules(g.token)).map((s) => s.userId));
  } catch (error) {
    console.error("[individual schedules] existing", error);
    return { ok: false, message: UNREACHABLE };
  }
  const now = new Date().toISOString();
  let skippedExisting = 0;
  let skippedNoAccount = 0;
  const entries: IndividualSchedule[] = [];
  for (const e of students) {
    const userId = e.user?.id;
    if (!userId) {
      skippedNoAccount++;
      continue;
    }
    if (skipExisting && existing.has(userId)) {
      skippedExisting++;
      continue;
    }
    entries.push({
      userId,
      enrollmentDocumentId: e.documentId,
      studentName: [e.firstName, e.lastName].filter(Boolean).join(" ").trim() || e.user?.email || "Student",
      email: e.user?.email ?? "",
      batchName: e.batchName ?? null,
      ...input,
      groupLabel,
      updatedAt: now,
      updatedBy: g.user.username,
    });
  }
  if (!entries.length) {
    return { ok: false, message: skippedExisting ? "Everyone in this batch already has a personal schedule. Untick “Skip” to replace them." : "None of these students has a portal account yet." };
  }
  try {
    await saveIndividualSchedules(g.token, entries);
  } catch (error) {
    console.error("[individual schedules] save", error);
    if (error instanceof StrapiError && error.status === 400) return { ok: false, message: error.message };
    return { ok: false, message: UNREACHABLE };
  }
  return { ok: true, data: { saved: entries.length, skippedExisting, skippedNoAccount, names: entries.slice(0, 3).map((x) => x.studentName) } };
}

export async function adminRemoveIndividualScheduleAction(userId: unknown): Promise<Result<null>> {
  const g = await guard();
  if (!g.ok) return g;
  if (typeof userId !== "number" || !Number.isInteger(userId) || userId <= 0) return { ok: false, message: "We couldn't find that schedule." };
  let removed: boolean;
  try {
    removed = await removeIndividualSchedule(g.token, userId);
  } catch (error) {
    console.error("[individual schedules] remove", error);
    return { ok: false, message: UNREACHABLE };
  }
  return removed ? { ok: true, data: null } : { ok: false, message: "That schedule was already removed. Refresh the list." };
}
