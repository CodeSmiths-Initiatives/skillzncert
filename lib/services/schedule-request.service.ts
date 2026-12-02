import "server-only";
import type { BatchType } from "@/lib/types/schedule.types";
import type { BatchChangeRequest, HybridDaysPreference } from "@/lib/types/schedule-request.types";
import type { WeekDay } from "@/lib/types/application.types";
import { mockId, userStore } from "./mock-store";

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
  input: { fromTimeBatch: BatchType | null; toTimeBatch: BatchType; reason: string }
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
