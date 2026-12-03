import "server-only";
/* eslint-disable @typescript-eslint/no-unused-vars -- mock services keep the real call signature (token) */
import type { BatchType } from "@/lib/types/schedule.types";
import type { BatchChangeRequest, HybridDaysPreference } from "@/lib/types/schedule-request.types";
import type { WeekDay } from "@/lib/types/application.types";
import { allEntries, mockId, setSharedStore, sharedStore, userStore } from "./mock-store";
import type { HybridPlan, RequestStatus } from "@/lib/types/schedule-request.types";

/**
 * MOCK — batch change requests and hybrid in-person days. Future Strapi:
 * POST/GET /api/batch-change-requests, PUT /api/enrollments/:id (hybridDays). See BACKEND_TODO.md.
 */
type Store = { requests: BatchChangeRequest[]; hybrid: HybridDaysPreference };
const seed = (): Store => ({ requests: [], hybrid: { inPersonDays: [], updatedAt: null } });

export async function fetchBatchChangeRequests(_token: string, userId: number): Promise<BatchChangeRequest[]> {
  return [...userStore("schedule-requests", userId, seed).requests];
}

export async function createBatchChangeRequest(
  _token: string,
  userId: number,
  input: { fromTimeBatch: BatchType | null; toTimeBatch: BatchType; reason: string; studentName?: string }
): Promise<BatchChangeRequest> {
  const store = userStore("schedule-requests", userId, seed);
  const request: BatchChangeRequest = { id: mockId("bcr"), ...input, status: "pending", createdAt: new Date().toISOString() };
  store.requests.unshift(request);
  return request;
}

export async function fetchHybridDays(_token: string, userId: number): Promise<HybridDaysPreference> {
  return { ...userStore("schedule-requests", userId, seed).hybrid };
}

export async function saveHybridDays(_token: string, userId: number, days: WeekDay[]): Promise<HybridDaysPreference> {
  const store = userStore("schedule-requests", userId, seed);
  store.hybrid = { inPersonDays: days, updatedAt: new Date().toISOString() };
  return { ...store.hybrid };
}

/* ---- Admin (Module 7): same store as the student side ---- */
export async function listAllBatchRequests(_token: string): Promise<(BatchChangeRequest & { userId: number })[]> {
  return allEntries<Store>("schedule-requests")
    .flatMap(([userId, s]) => s.requests.map((r) => ({ ...r, userId })))
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
}

export async function setBatchRequestStatus(
  _token: string,
  userId: number,
  requestId: string,
  status: Exclude<RequestStatus, "pending">
): Promise<BatchChangeRequest | null> {
  const r = userStore("schedule-requests", userId, seed).requests.find((x) => x.id === requestId);
  if (!r) return null;
  r.status = status;
  return { ...r };
}

const emptyPlan = (): HybridPlan => ({ morning: {}, noon: {}, evening: {} });

export async function getHybridPlan(_token: string): Promise<HybridPlan> {
  return structuredClone(sharedStore("hybrid-plan", emptyPlan));
}

export async function saveHybridPlan(_token: string, plan: HybridPlan): Promise<HybridPlan> {
  setSharedStore("hybrid-plan", structuredClone(plan));
  return structuredClone(plan);
}
