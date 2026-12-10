"use server";

/**
 * Admin: record a payment received outside Paystack (cash, bank transfer, POS, cheque).
 * Same amounts and order as the verified online checkout (checkout.actions.ts):
 * (a) mark paid + batch, (b) payment + audit log, (c) dues. Writes use strapiWriteToken().
 * Every call checks requireAdmin() (identity verified with Strapi).
 */

import { revalidatePath } from "next/cache";
import { logAuditAction } from "@/actions/audit/audit.actions";
import { requireAdmin } from "@/lib/auth/guards";
import { ADMIN_TOOLS_ENABLED, ADMIN_TOOLS_OFF, GRADUATE_PLANS_OFF } from "@/lib/config/features";
import {
  CHANNEL_REF_MAX,
  CHANNEL_REF_MIN,
  CHANNEL_REF_PATTERN,
  MANUAL_FEE_PER_INSTALMENT_KOBO,
  MANUAL_PAYMENTS_UNAVAILABLE,
  NOTE_MAX,
  lagosYmd,
  methodInfo,
  quoteDues,
  quoteNewPlan,
  type ManualDue,
  type ManualPaymentContext,
  type ManualPaymentReceipt,
  type ManualQuote,
  type RecordManualPaymentInput,
} from "@/lib/payments/manual-payment";
import {
  appliedPlanCategory,
  isPlanCategory,
  isPlanTier,
  isValidDueAmount,
  planDates,
  resolvePlan,
} from "@/lib/payments/pricing";
import { hasServerToken, strapiWriteToken } from "@/lib/payments/strapi-token";
import { CATEGORY_TO_PLAN_TYPE, isCategoryOffered } from "@/lib/plan-intent";
import { assignBatchToEnrollee } from "@/lib/services/batch.service";
import { updateEnrollmentPayment } from "@/lib/services/enrollment.service";
import { createPaymentDuesBatch, markPaymentDueAsPaid, type PaymentDueData } from "@/lib/services/payment-due.service";
import { createPayment, fetchPaymentByReference, type PaymentData } from "@/lib/services/payment.service";
import { generatePaymentDues } from "@/lib/utils/installment-calculator";

type Result<T> = { ok: true; data: T } | { ok: false; message: string };

const UNREACHABLE = "We couldn't reach the server. Check your connection and try again.";
const DOC_ID = /^[A-Za-z0-9]{6,64}$/;

/* ---------- Strict reads (throw on Strapi errors, never "empty") ---------- */

type AdminEnrollment = {
  documentId: string;
  firstName: string;
  lastName: string;
  isPaymentDone: boolean;
  batchName: string | null;
  currentEducationLevel: string | null;
  user: { id: number; email: string; username: string } | null;
};

async function strapiGet(path: string, token: string): Promise<Response> {
  return fetch(`${process.env.STRAPI_URL}${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
}

async function fetchEnrollment(documentId: string, token: string): Promise<AdminEnrollment | null> {
  const res = await strapiGet(`/api/enrollments/${encodeURIComponent(documentId)}?populate[user][fields][0]=email&populate[user][fields][1]=username`, token);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Enrollment lookup failed: ${res.status}`);
  const e = (await res.json())?.data;
  if (!e) return null;
  return {
    documentId: e.documentId,
    firstName: e.firstName ?? "",
    lastName: e.lastName ?? "",
    isPaymentDone: Boolean(e.isPaymentDone),
    batchName: e.batchName ?? null,
    currentEducationLevel: e.currentEducationLevel ?? null,
    user: e.user?.id ? { id: e.user.id, email: e.user.email ?? "", username: e.user.username ?? "" } : null,
  };
}

async function fetchEnrollmentPayments(documentId: string, token: string): Promise<PaymentData[]> {
  const res = await strapiGet(
    `/api/payments?filters[enrollmentDocumentId][$eq]=${encodeURIComponent(documentId)}&sort=paymentDate:desc&pagination[pageSize]=100`,
    token
  );
  if (!res.ok) throw new Error(`Payments lookup failed: ${res.status}`);
  return ((await res.json())?.data ?? []) as PaymentData[];
}

async function fetchEnrollmentDues(documentId: string, token: string): Promise<PaymentDueData[]> {
  const res = await strapiGet(
    `/api/payment-dues?filters[enrollmentDocumentId][$eq]=${encodeURIComponent(documentId)}&pagination[pageSize]=100`,
    token
  );
  if (!res.ok) throw new Error(`Dues lookup failed: ${res.status}`);
  return ((await res.json())?.data ?? []) as PaymentDueData[];
}

/** Open dues, earliest instalment first (the order they must be paid in). */
function openDues(dues: PaymentDueData[]): PaymentDueData[] {
  return dues
    .filter((d) => d.status === "pending" || d.status === "overdue")
    .sort((a, b) => a.installmentNumber - b.installmentNumber || +new Date(a.dueDate) - +new Date(b.dueDate));
}

function fullName(e: AdminEnrollment): string {
  return [e.firstName, e.lastName].filter(Boolean).join(" ").trim() || e.user?.email || "Student";
}

type Snapshot = { enrollment: AdminEnrollment; payments: PaymentData[]; dues: PaymentDueData[]; open: PaymentDueData[] };

async function snapshot(documentId: string, token: string): Promise<Snapshot | null> {
  const [enrollment, payments, dues] = await Promise.all([
    fetchEnrollment(documentId, token),
    fetchEnrollmentPayments(documentId, token),
    fetchEnrollmentDues(documentId, token),
  ]);
  if (!enrollment) return null;
  return { enrollment, payments, dues, open: openDues(dues) };
}

/** new: nothing recorded yet · instalments: open dues · done: paid, nothing open. */
function modeOf(s: Snapshot): ManualPaymentContext["mode"] {
  if (s.open.length) return "instalments";
  return s.payments.length ? "done" : "new";
}

/* ---------- Context for the form ---------- */

export async function getManualPaymentContextAction(enrollmentDocumentId: unknown): Promise<Result<ManualPaymentContext>> {
  const guard = await requireAdmin();
  if (!guard.ok) return { ok: false, message: guard.message };
  if (!ADMIN_TOOLS_ENABLED) return { ok: false, message: ADMIN_TOOLS_OFF };
  if (!hasServerToken()) return { ok: false, message: MANUAL_PAYMENTS_UNAVAILABLE };
  if (typeof enrollmentDocumentId !== "string" || !DOC_ID.test(enrollmentDocumentId)) {
    return { ok: false, message: "Choose a student first." };
  }

  let s: Snapshot | null;
  try {
    s = await snapshot(enrollmentDocumentId, strapiWriteToken(guard.token));
  } catch (error) {
    console.error("[manual payment] context", error);
    return { ok: false, message: UNREACHABLE };
  }
  if (!s) return { ok: false, message: "We couldn't find that student. Refresh the list and try again." };

  const now = Date.now();
  const dues: ManualDue[] = s.open.map((d) => ({
    documentId: d.documentId,
    planName: d.planName,
    installmentNumber: d.installmentNumber,
    totalInstallments: d.totalInstallments,
    dueAmount: Number(d.dueAmount),
    dueDate: d.dueDate,
    overdue: d.status === "overdue" || +new Date(d.dueDate) < now,
  }));
  const anyDue = s.open[0] ?? s.dues[0];
  const totalInstallments = anyDue?.totalInstallments ?? (s.payments.length ? 1 : 0);
  const applied = s.enrollment.currentEducationLevel;

  return {
    ok: true,
    data: {
      enrollmentDocumentId: s.enrollment.documentId,
      name: fullName(s.enrollment),
      email: s.enrollment.user?.email ?? "",
      isPaymentDone: s.enrollment.isPaymentDone,
      batchName: s.enrollment.batchName,
      mode: modeOf(s),
      defaultCategory: appliedPlanCategory(applied) ?? "online",
      dues,
      planName: anyDue?.planName ?? s.payments[0]?.planName ?? null,
      paidInstalments: Math.max(0, totalInstallments - s.open.length),
      totalInstallments,
      today: lagosYmd(),
    },
  };
}

/* ---------- Record ---------- */

// One save per student at a time on this server, and a repeat of the same submit
// (double click, retry after a slow response) returns the first result.
const inFlight = new Map<string, Promise<Result<ManualPaymentReceipt>>>();
const recent = new Map<string, { at: number; result: Result<ManualPaymentReceipt> }>();
const RECENT_MS = 10 * 60 * 1000;

function clean(v: unknown, max: number): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/** When the money was received: now if today, otherwise midday Lagos time. */
function receivedAt(ymd: string): Date {
  return ymd === lagosYmd() ? new Date() : new Date(`${ymd}T12:00:00+01:00`);
}

function randomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

/** SNC-<METHOD>-YYYYMMDD-XXXXXX, checked unused in Strapi. Never starts with Paystack's TRAN. */
async function newManualReference(code: string, token: string): Promise<string> {
  const day = lagosYmd().replace(/-/g, "");
  for (let i = 0; i < 5; i++) {
    const reference = `SNC-${code}-${day}-${randomCode()}`;
    if (!(await fetchPaymentByReference(reference, token))) return reference;
  }
  throw new Error("Could not generate a unique reference");
}

export async function recordManualPaymentAction(input: RecordManualPaymentInput): Promise<Result<ManualPaymentReceipt>> {
  const guard = await requireAdmin();
  if (!guard.ok) return { ok: false, message: guard.message };
  if (!ADMIN_TOOLS_ENABLED) return { ok: false, message: ADMIN_TOOLS_OFF };
  if (!hasServerToken()) return { ok: false, message: MANUAL_PAYMENTS_UNAVAILABLE };

  const submitToken = clean(input?.submitToken, 64);
  if (!submitToken) return { ok: false, message: "Please reopen the form and try again." };
  for (const [k, v] of recent) if (Date.now() - v.at > RECENT_MS) recent.delete(k);
  const repeat = recent.get(submitToken);
  if (repeat) return repeat.result;

  const enrollmentDocumentId = typeof input?.enrollmentDocumentId === "string" ? input.enrollmentDocumentId : "";
  if (!DOC_ID.test(enrollmentDocumentId)) return { ok: false, message: "Choose a student first." };
  if (inFlight.has(enrollmentDocumentId)) {
    return { ok: false, message: "A payment for this student is already being saved. Wait a moment, then refresh." };
  }

  const run = recordManualPayment(guard.user, guard.token, enrollmentDocumentId, input);
  inFlight.set(enrollmentDocumentId, run);
  try {
    const result = await run;
    recent.set(submitToken, { at: Date.now(), result });
    return result;
  } finally {
    inFlight.delete(enrollmentDocumentId);
  }
}

type Admin = { id: number; username: string; email: string };

async function recordManualPayment(
  admin: Admin,
  adminToken: string,
  enrollmentDocumentId: string,
  input: RecordManualPaymentInput
): Promise<Result<ManualPaymentReceipt>> {
  // Details
  const method = methodInfo(String(input.method ?? ""));
  if (!method) return { ok: false, message: "Choose how the payment was made." };
  const channelReference = clean(input.channelReference, CHANNEL_REF_MAX);
  if (method.refRequired && channelReference.length < CHANNEL_REF_MIN) {
    return { ok: false, message: `Enter the ${method.refNoun} so the payment can be traced.` };
  }
  if (channelReference && (channelReference.length < CHANNEL_REF_MIN || !CHANNEL_REF_PATTERN.test(channelReference))) {
    return { ok: false, message: `The ${method.refNoun} can use letters, numbers, spaces and - / . _ # (at least ${CHANNEL_REF_MIN} characters).` };
  }
  const receivedOn = typeof input.receivedOn === "string" ? input.receivedOn : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(receivedOn) || Number.isNaN(Date.parse(`${receivedOn}T00:00:00Z`))) {
    return { ok: false, message: "Choose the date the money was received." };
  }
  if (receivedOn > lagosYmd()) return { ok: false, message: "The date received can't be in the future." };
  if (receivedOn < "2020-01-01") return { ok: false, message: "Check the date received." };
  const note = clean(input.note, NOTE_MAX);

  const token = strapiWriteToken(adminToken);
  let s: Snapshot | null;
  try {
    s = await snapshot(enrollmentDocumentId, token);
  } catch (error) {
    console.error("[manual payment] lookup", error);
    return { ok: false, message: UNREACHABLE };
  }
  if (!s) return { ok: false, message: "We couldn't find that student. Refresh the list and try again." };
  const { enrollment } = s;
  if (!enrollment.user?.email) {
    return { ok: false, message: "This student has no portal account, so a payment can't be recorded for them yet." };
  }
  const user = enrollment.user;
  const mode = modeOf(s);
  const stale = "This student's payments changed since you opened the form. Close it and open it again to see the latest.";

  const paidAt = receivedAt(receivedOn);
  const month = paidAt.toLocaleString("en-US", { month: "long", timeZone: "Africa/Lagos" });
  const year = Number(paidAt.toLocaleString("en-US", { year: "numeric", timeZone: "Africa/Lagos" }));
  const studentName = fullName(enrollment);

  let reference: string;
  try {
    reference = await newManualReference(method.code, token);
  } catch (error) {
    console.error("[manual payment] reference", error);
    return { ok: false, message: UNREACHABLE };
  }

  const audit = (paymentDocumentId: string, quote: ManualQuote, extra: Record<string, unknown>) =>
    logAuditAction({
      action: "payment_completed",
      entityType: "payment",
      entityId: paymentDocumentId,
      description: `Recorded by ${admin.username}: ${method.value}, ${reference}. ₦${(quote.totalKobo / 100).toLocaleString("en-NG")} from ${studentName} for ${quote.planName} (${quote.label})`,
      severity: "info",
      metadata: {
        manual: true,
        method: method.value,
        reference,
        channelReference: channelReference || null,
        note: note || null,
        receivedOn,
        amountNaira: quote.amountKobo / 100,
        feeNaira: quote.feeKobo / 100,
        totalNaira: quote.totalKobo / 100,
        instalments: quote.instalments,
        student: studentName,
        studentUserId: user.id,
        enrollmentId: enrollment.documentId,
        ...extra,
      },
    });

  /* ----- A new plan ----- */
  if (input.kind === "new") {
    if (mode !== "new") return { ok: false, message: stale };
    const category = input.category;
    const tier = input.tier;
    if (!isPlanCategory(category) || !isPlanTier(tier)) return { ok: false, message: "Choose a plan." };
    // Open Graduate dues (from before a switch-off) can still be paid; only new Graduate plans are refused
    if (!isCategoryOffered(category)) return { ok: false, message: GRADUATE_PLANS_OFF };
    const plan = resolvePlan(category, tier);
    const quote = quoteNewPlan(category, tier, Boolean(input.full));
    if (!plan || !quote) return { ok: false, message: "Choose a plan." };

    // (a) Mark paid + batch (keep an existing batch)
    let batchName = enrollment.batchName;
    if (!enrollment.isPaymentDone) {
      const assignment = await assignBatchToEnrollee(token);
      batchName = assignment.batchName;
      const marked = await updateEnrollmentPayment(enrollment.documentId, true, token, batchName);
      if (!marked.success) {
        console.error("[manual payment] mark paid failed", marked.message);
        return { ok: false, message: "We couldn't mark the student as paid. Nothing was recorded; please try again." };
      }
    }

    // (b) Payment + audit
    const { expiryDate, nextPaymentDate } = planDates(category, tier, paidAt);
    const totalNaira = quote.totalKobo / 100;
    let paymentDocumentId: string;
    try {
      const created = await createPayment(
        {
          userDocumentId: String(user.id),
          enrollmentDocumentId: enrollment.documentId,
          paymentMode: method.value,
          month,
          year,
          amount: totalNaira,
          emailAddress: user.email,
          paymentDate: receivedOn, // Strapi `date` field: the Lagos date, never shifted by timezone
          reference,
          planId: plan.id,
          planName: plan.name,
          planAmount: totalNaira,
          planDiscount: plan.discount,
          expiryDate: expiryDate.toISOString(),
          nextPaymentDate: (quote.instalments < plan.installments.count ? nextPaymentDate : expiryDate).toISOString(),
        },
        token
      );
      paymentDocumentId = created.documentId;
    } catch (error) {
      console.error("[manual payment] create payment failed", error);
      return {
        ok: false,
        message: enrollment.isPaymentDone
          ? "We couldn't save the payment. Nothing was recorded; please try again."
          : "The student was marked as paid, but we couldn't save the payment record. Please record it again.",
      };
    }
    await audit(paymentDocumentId, quote, { planId: plan.id, category, tier, batchName });

    // (c) Remaining instalments: open dues, or already paid when the whole plan was paid
    if (plan.installments.count > 1) {
      try {
        const dues = generatePaymentDues({
          planId: plan.id,
          planType: CATEGORY_TO_PLAN_TYPE[category],
          userDocumentId: String(user.id),
          enrollmentDocumentId: enrollment.documentId,
          parentPaymentDocumentId: paymentDocumentId,
          emailAddress: user.email,
          startDate: paidAt,
          skipFirstInstallment: true,
        }).map((d) =>
          quote.instalments === plan.installments.count
            ? {
                ...d,
                status: "paid" as const,
                paidAmount: (Number(d.dueAmount) + MANUAL_FEE_PER_INSTALMENT_KOBO) / 100,
                paidDate: paidAt.toISOString(),
                paymentReference: reference,
                paymentDocumentId,
              }
            : d
        );
        const created = dues.length ? await createPaymentDuesBatch(dues, token) : [];
        if (created.length < dues.length) console.error("[manual payment] some dues were not created", reference);
      } catch (error) {
        console.error("[manual payment] creating dues failed", error);
      }
    }

    revalidateAll();
    return {
      ok: true,
      data: {
        paymentDocumentId,
        reference,
        studentName,
        studentEmail: user.email,
        planName: plan.name,
        label: quote.label,
        method: method.value,
        totalKobo: quote.totalKobo,
        paidAt: paidAt.toISOString(),
        batchName,
      },
    };
  }

  /* ----- Next instalment(s) ----- */
  if (input.kind === "instalments") {
    if (mode !== "instalments") return { ok: false, message: stale };
    const ids = Array.isArray(input.dueDocumentIds) ? input.dueDocumentIds.filter((x) => typeof x === "string") : [];
    if (!ids.length) return { ok: false, message: "Choose which instalments this payment covers." };
    const chosen = s.open.slice(0, ids.length);
    if (chosen.length !== ids.length || chosen.some((d, i) => d.documentId !== ids[i])) return { ok: false, message: stale };
    if (chosen.some((d) => !isValidDueAmount(d))) {
      console.error("[manual payment] due amount doesn't match payment-plans.ts", chosen.map((d) => d.documentId));
      return { ok: false, message: "This student's instalment amounts don't match their plan. Check the plan before recording a payment." };
    }
    const quote = quoteDues(
      chosen.map((d) => ({ ...d, dueAmount: Number(d.dueAmount) })),
      chosen.length
    );
    if (!quote) return { ok: false, message: "Choose which instalments this payment covers." };

    const first = chosen[0];
    const last = chosen[chosen.length - 1];
    const label = chosen.length === 1 ? `Installment ${first.installmentNumber}` : `Installments ${first.installmentNumber}-${last.installmentNumber}`;
    const totalNaira = quote.totalKobo / 100;

    let paymentDocumentId: string;
    try {
      const created = await createPayment(
        {
          userDocumentId: String(user.id),
          enrollmentDocumentId: enrollment.documentId,
          paymentMode: method.value,
          month,
          year,
          amount: totalNaira,
          emailAddress: user.email,
          paymentDate: receivedOn, // Strapi `date` field: the Lagos date, never shifted by timezone
          reference,
          planId: first.planId,
          planName: `${first.planName} - ${label}`,
          planAmount: totalNaira,
          planDiscount: 0,
        },
        token
      );
      paymentDocumentId = created.documentId;
    } catch (error) {
      console.error("[manual payment] create payment failed", error);
      return { ok: false, message: "We couldn't save the payment. Nothing was recorded; please try again." };
    }
    await audit(paymentDocumentId, quote, { planId: first.planId, dueDocumentIds: chosen.map((d) => d.documentId) });

    const failed: number[] = [];
    for (const due of chosen) {
      try {
        await markPaymentDueAsPaid(
          due.documentId,
          {
            paidAmount: (Number(due.dueAmount) + MANUAL_FEE_PER_INSTALMENT_KOBO) / 100,
            paidDate: paidAt.toISOString(),
            paymentReference: reference,
            paymentDocumentId,
          },
          token
        );
      } catch (error) {
        console.error("[manual payment] mark due paid failed", due.documentId, error);
        failed.push(due.installmentNumber);
      }
    }
    if (failed.length) {
      await logAuditAction({
        action: "update",
        entityType: "payment",
        entityId: paymentDocumentId,
        description: `Manual payment ${reference} saved, but instalment ${failed.join(", ")} could not be marked paid`,
        severity: "warning",
        metadata: { reference, failedInstalments: failed },
      });
      revalidateAll();
      return {
        ok: false,
        message: `The payment was saved (${reference}), but instalment ${failed.join(", ")} still shows as open. Keep the reference and ask support to update it.`,
      };
    }

    revalidateAll();
    return {
      ok: true,
      data: {
        paymentDocumentId,
        reference,
        studentName,
        studentEmail: user.email,
        planName: first.planName,
        label: quote.label,
        method: method.value,
        totalKobo: quote.totalKobo,
        paidAt: paidAt.toISOString(),
        batchName: enrollment.batchName,
      },
    };
  }

  return { ok: false, message: mode === "done" ? "This student has paid in full. There is nothing left to record." : stale };
}

function revalidateAll() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/payments");
  revalidatePath("/dashboard/payments/history");
  revalidatePath("/dashboard/enrollees");
}

