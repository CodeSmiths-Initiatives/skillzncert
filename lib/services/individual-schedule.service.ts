import "server-only";
/* eslint-disable @typescript-eslint/no-unused-vars -- mock services keep the real call signature (token) */
import type { IndividualSchedule } from "@/lib/schedule/individual";
import { sharedStore } from "./mock-store";

/**
 * MOCK — individual class schedules, one per student, keyed by user id. Future Strapi:
 * GET/POST/PUT/DELETE /api/individual-schedules (see BACKEND_TODO.md). Lives in server memory.
 */
type Store = Map<number, IndividualSchedule>;
const store = () => sharedStore<Store>("individual-schedules", () => new Map());

export async function fetchIndividualSchedules(_token: string): Promise<IndividualSchedule[]> {
  return [...store().values()].map((s) => structuredClone(s));
}

export async function fetchMyIndividualSchedule(_token: string, userId: number): Promise<IndividualSchedule | null> {
  const s = store().get(userId);
  return s ? structuredClone(s) : null;
}

/** Creates or replaces each student's schedule. */
export async function saveIndividualSchedules(_token: string, schedules: IndividualSchedule[]): Promise<IndividualSchedule[]> {
  for (const s of schedules) store().set(s.userId, structuredClone(s));
  return schedules.map((s) => structuredClone(s));
}

export async function removeIndividualSchedule(_token: string, userId: number): Promise<boolean> {
  return store().delete(userId);
}
