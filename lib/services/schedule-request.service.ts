import "server-only";
/* eslint-disable @typescript-eslint/no-unused-vars -- keeps the call signatures the actions already use */
import type { BatchType } from "@/lib/types/schedule.types";
import type { BatchChangeRequest, HybridDaysPreference, HybridPlan, RequestStatus } from "@/lib/types/schedule-request.types";
import type { WeekDay } from "@/lib/types/application.types";
import { isNotFound, strapi, strapiAll } from "./strapi";

/**
 * Class time changes (/api/batch-change-requests), a student's in-person days (saved on their
 * own enrollment) and the staff day plan (/api/hybrid-plan). Approving a change moves the
 * student's enrollment.timeBatch in Strapi.
 */
type RequestRow = {
  documentId: string;
  fromTimeBatch: BatchType | null;
  toTimeBatch: BatchType;
  reason: string;
  status: RequestStatus;
  createdAt: string;
  studentName?: string | null;
  user?: { id: number } | null;
};
type OwnEnrollment = { documentId: string; hybridDays?: WeekDay[] | null; hybridDaysUpdatedAt?: string | null };

const view = (r: RequestRow): BatchChangeRequest => ({
  id: r.documentId,
  fromTimeBatch: r.fromTimeBatch ?? null,
  toTimeBatch: r.toTimeBatch,
  reason: r.reason,
  status: r.status,
  createdAt: r.createdAt,
  studentName: r.studentName ?? undefined,
});

const NEWEST = { sort: "createdAt:desc" };

async function ownEnrollment(token: string, userId: number): Promise<OwnEnrollment | null> {
  const json = await strapi<{ data: OwnEnrollment[] }>(token, "/enrollments", {
    query: { "filters[user][id][$eq]": userId, "pagination[pageSize]": 1 },
  });
  return json.data?.[0] ?? null;
}

/* ---- Student ---- */
export async function fetchBatchChangeRequests(token: string, _userId: number): Promise<BatchChangeRequest[]> {
  return (await strapiAll<RequestRow>(token, "/batch-change-requests", NEWEST)).map(view);
}

/** The student's name is taken from their login by Strapi. */
export async function createBatchChangeRequest(
  token: string,
  _userId: number,
  input: { fromTimeBatch: BatchType | null; toTimeBatch: BatchType; reason: string; studentName?: string }
): Promise<BatchChangeRequest> {
  const json = await strapi<{ data: RequestRow }>(token, "/batch-change-requests", {
    method: "POST",
    body: { data: { fromTimeBatch: input.fromTimeBatch, toTimeBatch: input.toTimeBatch, reason: input.reason } },
  });
  return view(json.data);
}

export async function fetchHybridDays(token: string, userId: number): Promise<HybridDaysPreference> {
  const e = await ownEnrollment(token, userId);
  return { inPersonDays: e?.hybridDays ?? [], updatedAt: e?.hybridDaysUpdatedAt ?? null };
}

export async function saveHybridDays(token: string, userId: number, days: WeekDay[]): Promise<HybridDaysPreference> {
  const e = await ownEnrollment(token, userId);
  if (!e) throw new Error("no enrollment");
  const json = await strapi<{ data: OwnEnrollment }>(token, `/enrollments/${encodeURIComponent(e.documentId)}`, {
    method: "PUT",
    body: { data: { hybridDays: days } },
  });
  return { inPersonDays: json.data.hybridDays ?? [], updatedAt: json.data.hybridDaysUpdatedAt ?? null };
}

/* ---- Admin ---- */
export async function listAllBatchRequests(token: string): Promise<(BatchChangeRequest & { userId: number })[]> {
  const rows = await strapiAll<RequestRow>(token, "/batch-change-requests", NEWEST);
  return rows.map((r) => ({ ...view(r), userId: r.user?.id ?? 0 }));
}

export async function setBatchRequestStatus(
  token: string,
  _userId: number,
  requestId: string,
  status: Exclude<RequestStatus, "pending">
): Promise<BatchChangeRequest | null> {
  try {
    const json = await strapi<{ data: RequestRow }>(token, `/batch-change-requests/${encodeURIComponent(requestId)}`, {
      method: "PUT",
      body: { data: { status } },
    });
    return view(json.data);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

const emptyPlan = (): HybridPlan => ({ morning: {}, noon: {}, evening: {} });

export async function getHybridPlan(token: string): Promise<HybridPlan> {
  try {
    const json = await strapi<{ data: { plan?: HybridPlan | null } | null }>(token, "/hybrid-plan");
    return { ...emptyPlan(), ...(json?.data?.plan ?? {}) };
  } catch (error) {
    if (isNotFound(error)) return emptyPlan();
    throw error;
  }
}

export async function saveHybridPlan(token: string, plan: HybridPlan): Promise<HybridPlan> {
  const json = await strapi<{ data: { plan: HybridPlan } }>(token, "/hybrid-plan", { method: "PUT", body: { data: { plan } } });
  return { ...emptyPlan(), ...json.data.plan };
}
