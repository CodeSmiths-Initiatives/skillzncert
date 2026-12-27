"use server";

/**
 * Server actions for the flag-only student features (mock services).
 * Every action: flag must be on, the student comes from the verified session on the server
 * (never an id from the browser), input is validated, errors are readable.
 */
import { StrapiError } from "@/lib/services/strapi";
import { requireUser } from "@/lib/auth/guards";
import { normalisePhone, PHONE_ERROR } from "@/lib/application/phone";
import { NEW_FEATURES_ENABLED } from "@/lib/config/features";
import { fetchAnnouncements, markAnnouncementRead } from "@/lib/services/announcement.service";
import { createDataLineRequest, fetchCurrentDataLine, fetchDataDeliveries, fetchDataLineRequests } from "@/lib/services/free-data.service";
import { fetchReferralSummary } from "@/lib/services/referral.service";
import {
  createBatchChangeRequest,
  fetchBatchChangeRequests,
  fetchHybridDays,
  getHybridPlan,
  saveHybridDays,
} from "@/lib/services/schedule-request.service";
import { createTicket, fetchTickets, replyToTicket } from "@/lib/services/support-ticket.service";
import { fetchMyIndividualSchedule } from "@/lib/services/individual-schedule.service";
import { fetchSemesterRecord, fetchSemesterSettings, fetchSessions } from "@/lib/services/semester.service";
import { fetchPaymentDuesByUser } from "@/lib/services/payment-due.service";
import { fetchPaymentsByUser } from "@/lib/services/payment.service";
import { feeProgressFrom, isDue, newRecord, semesterNow, type FeeProgress, type Now, type StudentSemester } from "@/lib/semester/semesters";
import type { IndividualSchedule } from "@/lib/schedule/individual";
import { getEnrollmentData } from "@/lib/services/enrollment.service";
import { APPLICATION_TO_PLAN_CATEGORY } from "@/lib/payments/pricing";
import type { Announcement } from "@/lib/types/announcement.types";
import type { DataDelivery, DataLineChangeRequest, DataNetwork } from "@/lib/types/free-data.types";
import type { ReferralSummary } from "@/lib/types/referral.types";
import type { BatchChangeRequest, HybridDaysPreference, HybridPlan } from "@/lib/types/schedule-request.types";
import type { BatchType } from "@/lib/types/schedule.types";
import type { SupportTicket, TicketCategory } from "@/lib/types/support.types";
import type { WeekDay } from "@/lib/types/application.types";

type Result<T> = { ok: true; data: T } | { ok: false; message: string };

const OFF = "This feature isn't available yet.";
const FAILED = "Something went wrong. Please try again.";

async function session() {
  if (!NEW_FEATURES_ENABLED) return { ok: false as const, message: OFF };
  return requireUser();
}

async function run<T>(fn: (s: { userId: number; token: string; username: string; email: string }) => Promise<T>): Promise<Result<T>> {
  const s = await session();
  if (!s.ok) return s;
  try {
    return { ok: true, data: await fn({ userId: s.user.id, token: s.token, username: s.user.username, email: s.user.email }) };
  } catch (error) {
    console.error("[student action]", error);
    // Strapi's own refusals are written to be shown (e.g. "You already have a change waiting")
    if (error instanceof StrapiError && error.status >= 400 && error.status < 500 && error.status !== 401) {
      return { ok: false, message: error.message };
    }
    return { ok: false, message: FAILED };
  }
}

const TIME_BATCHES: BatchType[] = ["morning", "noon", "evening"];
const DAYS: WeekDay[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const NETWORKS: DataNetwork[] = ["Mtn", "Glo", "Airtel", "mobile9"];
const CATEGORIES: TicketCategory[] = ["payment", "class", "account", "data", "other"];

/* Announcements */
export async function getAnnouncementsAction(): Promise<Result<Announcement[]>> {
  return run(async ({ token, userId }) => {
    // Audience: the student's application category (all-audience posts always included)
    const enrollment = await getEnrollmentData(userId, token).catch(() => null);
    const audience = enrollment?.currentEducationLevel ? APPLICATION_TO_PLAN_CATEGORY[enrollment.currentEducationLevel] : undefined;
    return fetchAnnouncements(token, userId, audience);
  });
}
export async function markAnnouncementReadAction(id: unknown): Promise<Result<null>> {
  if (typeof id !== "string") return { ok: false, message: FAILED };
  return run(async ({ token, userId }) => (await markAnnouncementRead(token, userId, id), null));
}

/* Batch change + hybrid days */
export async function getScheduleRequestsAction(): Promise<Result<{ requests: BatchChangeRequest[]; hybrid: HybridDaysPreference }>> {
  return run(async ({ token, userId }) => ({
    requests: await fetchBatchChangeRequests(token, userId),
    hybrid: await fetchHybridDays(token, userId),
  }));
}
export async function requestBatchChangeAction(input: { from: unknown; to: unknown; reason: unknown }): Promise<Result<BatchChangeRequest>> {
  const to = input.to as BatchType;
  const from = (TIME_BATCHES as unknown[]).includes(input.from) ? (input.from as BatchType) : null;
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  if (!TIME_BATCHES.includes(to)) return { ok: false, message: "Choose the batch you'd like to move to." };
  if (from === to) return { ok: false, message: "You're already in that batch." };
  if (reason.length < 10) return { ok: false, message: "Tell us briefly why you'd like to change (at least 10 characters)." };
  if (reason.length > 500) return { ok: false, message: "Please keep your reason under 500 characters." };
  return run(({ token, userId, username }) =>
    createBatchChangeRequest(token, userId, { fromTimeBatch: from, toTimeBatch: to, reason, studentName: username })
  );
}
export async function saveHybridDaysAction(days: unknown): Promise<Result<HybridDaysPreference>> {
  if (!Array.isArray(days) || days.some((d) => !DAYS.includes(d))) return { ok: false, message: "Choose your in-person days." };
  if (days.length === 0) return { ok: false, message: "Pick at least one in-person day." };
  return run(({ token, userId }) => saveHybridDays(token, userId, days as WeekDay[]));
}

/* Free data */
export async function getFreeDataAction(): Promise<Result<{ deliveries: DataDelivery[]; requests: DataLineChangeRequest[]; network: string; number: string }>> {
  return run(async ({ token, userId }) => {
    const enrollment = await getEnrollmentData(userId, token);
    if (!enrollment || !enrollment.isPaymentDone) return { deliveries: [], requests: [], network: "", number: "" };
    const network = (NETWORKS.includes(enrollment.preferredNetwork as DataNetwork) ? enrollment.preferredNetwork : "Mtn") as DataNetwork;
    const original = { network, number: normalisePhone(enrollment.numberForData) ?? enrollment.numberForData };
    const [deliveries, requests, line] = await Promise.all([
      fetchDataDeliveries(token, userId, { ...original, startDate: enrollment.createdAt }),
      fetchDataLineRequests(token, userId),
      fetchCurrentDataLine(token, original),
    ]);
    return { deliveries, requests, network: line.network, number: line.number };
  });
}
export async function requestDataLineChangeAction(input: { network: unknown; number: unknown }): Promise<Result<DataLineChangeRequest>> {
  if (!NETWORKS.includes(input.network as DataNetwork)) return { ok: false, message: "Choose a network." };
  const number = typeof input.number === "string" ? normalisePhone(input.number) : null;
  if (!number) return { ok: false, message: PHONE_ERROR };
  return run(({ token, userId }) => createDataLineRequest(token, userId, { network: input.network as DataNetwork, number }));
}

/* Referrals */
export async function getReferralsAction(): Promise<Result<ReferralSummary>> {
  return run(({ token, userId, username }) => fetchReferralSummary(token, userId, username));
}

/* Support */
export async function getTicketsAction(): Promise<Result<SupportTicket[]>> {
  return run(({ token, userId }) => fetchTickets(token, userId));
}
export async function createTicketAction(input: { subject: unknown; category: unknown; message: unknown }): Promise<Result<SupportTicket>> {
  const subject = typeof input.subject === "string" ? input.subject.trim() : "";
  const message = typeof input.message === "string" ? input.message.trim() : "";
  if (subject.length < 3) return { ok: false, message: "Add a short subject." };
  if (subject.length > 120) return { ok: false, message: "Please keep the subject under 120 characters." };
  if (!CATEGORIES.includes(input.category as TicketCategory)) return { ok: false, message: "Choose a topic." };
  if (message.length < 10) return { ok: false, message: "Describe the problem in a sentence or two (at least 10 characters)." };
  if (message.length > 2000) return { ok: false, message: "Please keep your message under 2,000 characters." };
  return run(({ token, userId, username, email }) =>
    createTicket(token, userId, { subject, category: input.category as TicketCategory, message }, { name: username, email })
  );
}
export async function replyToTicketAction(input: { ticketId: unknown; message: unknown }): Promise<Result<SupportTicket>> {
  const message = typeof input.message === "string" ? input.message.trim() : "";
  if (typeof input.ticketId !== "string") return { ok: false, message: FAILED };
  if (message.length < 2) return { ok: false, message: "Write a reply first." };
  if (message.length > 2000) return { ok: false, message: "Please keep your message under 2,000 characters." };
  return run(async ({ token, userId }) => {
    const t = await replyToTicket(token, userId, input.ticketId as string, message);
    if (!t) throw new Error("ticket not found");
    return t;
  });
}

/** The admin's online / in-person day plan per batch (flag only). */
export async function getHybridPlanAction(): Promise<Result<HybridPlan>> {
  return run(({ token }) => getHybridPlan(token));
}

/* ---------------- Individual (personal) class schedule ---------------- */
/** The student's own personal schedule, if the admin set one (any status; the page decides what applies). */
export async function getMyIndividualScheduleAction(): Promise<Result<IndividualSchedule | null>> {
  return run(async ({ userId, token }) => {
    const s = await fetchMyIndividualSchedule(token, userId);
    // Only what the student needs: no admin name
    return s ? { ...s, updatedBy: "" } : null;
  });
}

/* ---------------- Semester card ---------------- */
export type MySemester = { record: StudentSemester; due: boolean; now: Now; fee: FeeProgress };

/** The student's own semester, or null when admissions hides semesters or they aren't enrolled yet. */
export async function getMySemesterAction(): Promise<Result<MySemester | null>> {
  return run(async ({ userId, token }) => {
    const [settings, sessions, stored] = await Promise.all([fetchSemesterSettings(token), fetchSessions(token), fetchSemesterRecord(token, userId)]);
    if (!settings.showToStudents) return null;
    const enrollment = await getEnrollmentData(userId, token);
    if (!enrollment || (!enrollment.isPaymentDone && !stored)) return null;
    const record = stored ?? newRecord(userId, enrollment.createdAt || new Date().toISOString(), sessions);
    const [dues, payments] = await Promise.all([fetchPaymentDuesByUser(userId, token), fetchPaymentsByUser(userId, token)]);
    const live = dues.filter((d) => d.enrollmentDocumentId === enrollment.documentId);
    const mine = payments.filter((p) => p.enrollmentDocumentId === enrollment.documentId);
    const fee = feeProgressFrom(live, mine);
    // Only the student's own history, without who moved them
    return { record: { ...record, history: record.history.map((h) => ({ ...h, by: "" })) }, due: isDue(record, sessions, settings), now: semesterNow(sessions), fee };
  });
}
