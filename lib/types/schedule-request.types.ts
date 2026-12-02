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
};

export type HybridDaysPreference = {
  inPersonDays: WeekDay[];
  updatedAt: string | null;
};
