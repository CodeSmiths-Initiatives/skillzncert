"use server";

/**
 * Admin actions for flag-only features (mock services shared with the student side).
 * Every action: flag on + requireAdmin() (verified with Strapi). Inputs validated.
 */
import { StrapiError } from "@/lib/services/strapi";
import { requireAdmin } from "@/lib/auth/guards";
import { adminReadToken } from "@/lib/auth/admin-token";
import { normalisePhone } from "@/lib/application/phone";
import { FINANCE_TOOLS_ENABLED, FINANCE_TOOLS_OFF, NEW_FEATURES_ENABLED } from "@/lib/config/features";
import {
  createAnnouncement,
  deleteAnnouncement,
  fetchAllAnnouncements,
  setAnnouncementPinned,
} from "@/lib/services/announcement.service";
import { listDataLines, recordDelivery, setLineRequestStatus } from "@/lib/services/free-data.service";
import {
  fetchPaymentSettingsDraft,
  livePaymentSettings,
  savePaymentSettingsDraft,
  type PaymentSettings,
} from "@/lib/services/payment-settings.service";
import {
  getHybridPlan,
  listAllBatchRequests,
  saveHybridPlan,
  setBatchRequestStatus,
} from "@/lib/services/schedule-request.service";
import {
  adminReplyToTicket,
  listAllTickets,
  setTicketStatus,
  type InboxTicket,
} from "@/lib/services/support-ticket.service";
import { PLAN_CATEGORIES, isCategoryOffered } from "@/lib/plan-intent";
import type { Announcement, AnnouncementInput } from "@/lib/types/announcement.types";
import type { DataDelivery, DataLine, DataLineChangeRequest, DataNetwork } from "@/lib/types/free-data.types";
import type { BatchChangeRequest, HybridPlan } from "@/lib/types/schedule-request.types";
import type { SupportTicket, TicketStatus } from "@/lib/types/support.types";

type Result<T> = { ok: true; data: T } | { ok: false; message: string };
const OFF = "This feature isn't available yet.";
const FAILED = "Something went wrong. Please try again.";

async function admin<T>(fn: (token: string) => Promise<T>): Promise<Result<T>> {
  if (!NEW_FEATURES_ENABLED) return { ok: false, message: OFF };
  const g = await requireAdmin();
  if (!g.ok) return g;
  try {
    return { ok: true, data: await fn(g.token) };
  } catch (error) {
    console.error("[admin mock action]", error);
    // Strapi's own refusals are written to be shown (e.g. "You already have a change waiting")
    if (error instanceof StrapiError && error.status >= 400 && error.status < 500 && error.status !== 401) {
      return { ok: false, message: error.message };
    }
    return { ok: false, message: FAILED };
  }
}

const int = (v: unknown) => (typeof v === "number" && Number.isInteger(v) ? v : Number.NaN);

/* ---------------- Announcements ---------------- */
const CATS = ["general", "class", "payment", "event"];
const PRIOS = ["normal", "important", "urgent"];
const AUDS = ["all", ...PLAN_CATEGORIES.filter(isCategoryOffered)];

export async function adminListAnnouncementsAction(): Promise<Result<Announcement[]>> {
  return admin((t) => fetchAllAnnouncements(t));
}
export async function adminCreateAnnouncementAction(input: Partial<AnnouncementInput>): Promise<Result<Announcement>> {
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const body = typeof input.body === "string" ? input.body.trim() : "";
  if (title.length < 3 || title.length > 120) return { ok: false, message: "Add a title of 3–120 characters." };
  if (body.length < 10 || body.length > 2000) return { ok: false, message: "Write a message of 10–2,000 characters." };
  if (!CATS.includes(String(input.category)) || !PRIOS.includes(String(input.priority)) || !AUDS.includes(String(input.audience))) {
    return { ok: false, message: "Choose a category, priority and audience." };
  }
  return admin((t) => createAnnouncement(t, { title, body, category: input.category!, priority: input.priority!, audience: input.audience!, pinned: Boolean(input.pinned) }));
}
export async function adminPinAnnouncementAction(id: unknown, pinned: unknown): Promise<Result<Announcement>> {
  if (typeof id !== "string") return { ok: false, message: FAILED };
  return admin(async (t) => {
    const a = await setAnnouncementPinned(t, id, Boolean(pinned));
    if (!a) throw new Error("not found");
    return a;
  });
}
export async function adminDeleteAnnouncementAction(id: unknown): Promise<Result<null>> {
  if (typeof id !== "string") return { ok: false, message: FAILED };
  return admin(async (t) => {
    if (!(await deleteAnnouncement(t, id))) throw new Error("not found");
    return null;
  });
}

/* ---------------- Free data ---------------- */
const NETWORKS: DataNetwork[] = ["Mtn", "Glo", "Airtel", "mobile9"];
const METHODS = ["VTU app", "Network app / USSD", "Other"];

export async function adminListDataLinesAction(): Promise<Result<{ lines: DataLine[]; skipped: number }>> {
  return admin(async (token) => {
    // Paid enrollments (real) with their user id, read with the admin token
    const params = new URLSearchParams({
      "filters[isPaymentDone][$eq]": "true",
      "populate[user][fields][0]": "username",
      "pagination[pageSize]": "100",
      sort: "createdAt:asc",
    });
    const res = await fetch(`${process.env.STRAPI_URL}/api/enrollments?${params.toString()}`, {
      headers: { Authorization: `Bearer ${adminReadToken(token)}` },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`enrollments ${res.status}`);
    const rows = ((await res.json())?.data ?? []) as {
      firstName: string;
      lastName: string;
      preferredNetwork: string;
      numberForData: string;
      createdAt: string;
      user?: { id: number } | null;
    }[];
    const withUser = rows.filter((r) => r.user?.id);
    const lines = await listDataLines(
      token,
      withUser.map((r) => ({
        userId: r.user!.id,
        name: `${r.firstName} ${r.lastName}`,
        network: (NETWORKS.includes(r.preferredNetwork as DataNetwork) ? r.preferredNetwork : "Mtn") as DataNetwork,
        number: normalisePhone(r.numberForData) ?? r.numberForData,
        startDate: r.createdAt,
      }))
    );
    return { lines, skipped: rows.length - withUser.length };
  });
}
export async function adminRecordDeliveryAction(input: { userId: unknown; month: unknown; status: unknown; method?: unknown; transactionId?: unknown }): Promise<Result<DataDelivery>> {
  const userId = int(input.userId);
  const month = int(input.month);
  if (!Number.isInteger(userId) || !(month >= 1 && month <= 12)) return { ok: false, message: FAILED };
  if (input.status !== "delivered" && input.status !== "failed") return { ok: false, message: "Choose delivered or failed." };
  const method = METHODS.includes(String(input.method)) ? (input.method as DataDelivery["method"]) : undefined;
  const transactionId = typeof input.transactionId === "string" ? input.transactionId.trim().slice(0, 60) : undefined;
  if (input.status === "delivered" && !transactionId) return { ok: false, message: "Add the transaction ID from the transfer." };
  return admin(async (t) => {
    const d = await recordDelivery(t, userId, month, { status: input.status as "delivered" | "failed", method, transactionId });
    if (!d) throw new Error("delivery not found");
    return d;
  });
}
export async function adminSetLineRequestAction(input: { userId: unknown; requestId: unknown; status: unknown }): Promise<Result<DataLineChangeRequest>> {
  const userId = int(input.userId);
  if (!Number.isInteger(userId) || typeof input.requestId !== "string") return { ok: false, message: FAILED };
  if (input.status !== "approved" && input.status !== "declined") return { ok: false, message: FAILED };
  return admin(async (t) => {
    const r = await setLineRequestStatus(t, userId, input.requestId as string, input.status as "approved" | "declined");
    if (!r) throw new Error("request not found");
    return r;
  });
}

/* ---------------- Support inbox ---------------- */
export async function adminListTicketsAction(): Promise<Result<InboxTicket[]>> {
  return admin((t) => listAllTickets(t));
}
export async function adminReplyTicketAction(input: { userId: unknown; ticketId: unknown; message: unknown }): Promise<Result<SupportTicket>> {
  const userId = int(input.userId);
  const message = typeof input.message === "string" ? input.message.trim() : "";
  if (!Number.isInteger(userId) || typeof input.ticketId !== "string") return { ok: false, message: FAILED };
  if (message.length < 2 || message.length > 2000) return { ok: false, message: "Write a reply of up to 2,000 characters." };
  return admin(async (t) => {
    const r = await adminReplyToTicket(t, userId, input.ticketId as string, message);
    if (!r) throw new Error("ticket not found");
    return r;
  });
}
export async function adminSetTicketStatusAction(input: { userId: unknown; ticketId: unknown; status: unknown }): Promise<Result<SupportTicket>> {
  const userId = int(input.userId);
  const status = input.status as TicketStatus;
  if (!Number.isInteger(userId) || typeof input.ticketId !== "string" || !["open", "answered", "resolved"].includes(status)) {
    return { ok: false, message: FAILED };
  }
  return admin(async (t) => {
    const r = await setTicketStatus(t, userId, input.ticketId as string, status);
    if (!r) throw new Error("ticket not found");
    return r;
  });
}

/* ---------------- Batch change approvals + hybrid plan ---------------- */
export async function adminListBatchRequestsAction(): Promise<Result<(BatchChangeRequest & { userId: number })[]>> {
  return admin((t) => listAllBatchRequests(t));
}
export async function adminSetBatchRequestAction(input: { userId: unknown; requestId: unknown; status: unknown }): Promise<Result<BatchChangeRequest>> {
  const userId = int(input.userId);
  if (!Number.isInteger(userId) || typeof input.requestId !== "string") return { ok: false, message: FAILED };
  if (input.status !== "approved" && input.status !== "declined") return { ok: false, message: FAILED };
  return admin(async (t) => {
    const r = await setBatchRequestStatus(t, userId, input.requestId as string, input.status as "approved" | "declined");
    if (!r) throw new Error("request not found");
    return r;
  });
}
export async function adminGetHybridPlanAction(): Promise<Result<HybridPlan>> {
  return admin((t) => getHybridPlan(t));
}
export async function adminSaveHybridPlanAction(plan: unknown): Promise<Result<HybridPlan>> {
  const batches = ["morning", "noon", "evening"];
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const p = plan as Record<string, Record<string, string>>;
  const valid =
    p && typeof p === "object" &&
    batches.every((b) => p[b] && typeof p[b] === "object" && Object.entries(p[b]).every(([d, m]) => days.includes(d) && (m === "online" || m === "physical")));
  if (!valid) return { ok: false, message: "That day plan isn't valid. Please try again." };
  return admin((t) => saveHybridPlan(t, plan as HybridPlan));
}

/* ---------------- Payment settings (preview only) ---------------- */
export async function adminGetPaymentSettingsAction(): Promise<Result<{ live: PaymentSettings; draft: PaymentSettings }>> {
  if (!FINANCE_TOOLS_ENABLED) return { ok: false, message: FINANCE_TOOLS_OFF };
  return admin(async (t) => ({ live: livePaymentSettings(), draft: await fetchPaymentSettingsDraft(t) }));
}
export async function adminSavePaymentSettingsAction(draft: PaymentSettings): Promise<Result<PaymentSettings>> {
  if (!FINANCE_TOOLS_ENABLED) return { ok: false, message: FINANCE_TOOLS_OFF };
  const okNum = (n: unknown, min = 0) => typeof n === "number" && Number.isFinite(n) && n >= min;
  if (!draft || !okNum(draft.feeKobo) || !Array.isArray(draft.plans)) return { ok: false, message: "Check the fee and plan amounts." };
  for (const p of draft.plans) {
    if (!okNum(p.amountKobo, 1) || !okNum(p.firstKobo, 1) || !okNum(p.subsequentKobo) || !okNum(p.instalments, 1) || !okNum(p.intervalMonths)) {
      return { ok: false, message: `Check the amounts for ${p.name ?? "a plan"}.` };
    }
    if (p.firstKobo + p.subsequentKobo * (p.instalments - 1) !== p.amountKobo) {
      return { ok: false, message: `${p.name}: the instalments don't add up to the plan total.` };
    }
  }
  return admin((t) => savePaymentSettingsDraft(t, draft));
}
