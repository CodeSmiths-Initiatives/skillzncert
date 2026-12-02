import type { BatchType } from "./schedule.types";
import type { WeekDay } from "./application.types";

export type RequestStatus = "pending" | "approved" | "declined";

export type BatchChangeRequest = {
  id: string;
  fromTimeBatch: BatchType | null;
  toTimeBatch: BatchType;
  reason: string;
  status: RequestStatus;
  createdAt: string;
  studentName?: string;
};

export type DayMode = "online" | "physical";
/** Admin plan for hybrid classes: per time batch, which weekdays are in person. */
export type HybridPlan = Record<BatchType, Partial<Record<WeekDay, DayMode>>>;

export type HybridDaysPreference = {
  inPersonDays: WeekDay[];
  updatedAt: string | null;
};
