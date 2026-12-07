"use server";

/**
 * Plan checkout and server-side payment verification.
 *
 * startPlanCheckoutAction  – builds the Paystack config on the server (amount from
 *                            payment-plans.ts + fee, reference, subaccount from env).
 * verifyPlanPaymentAction  – asks Paystack whether the payment really succeeded, checks it
 *                            belongs to this student and matches the expected amount, then
 *                            records it exactly once, in the original order:
 *                            (a) mark paid + batch, (b) payment + audit log, (c) dues.
 * Nothing is read from the URL except the reference.
 */

import { revalidatePath } from "next/cache";
import { logAuditAction, logPaymentCompleted } from "@/actions/audit/audit.actions";
import { getAuthUser } from "@/lib/auth/get-auth-user";
import { fetchOwnEnrollment } from "@/lib/payments/own-enrollment";
import { readMetadata, verifyPaystackTransaction, type PaystackTransaction } from "@/lib/payments/paystack-server";
import { clearPendingReference, readPendingReference, setPendingReference } from "@/lib/payments/pending-ref";
import {
  APPLICATION_TO_PLAN_CATEGORY,
  CATEGORY_LABELS,
  expectedFirstChargeKobo,
  PLATFORM_FEE_KOBO,
  isPlanCategory,
  isPlanTier,
  planDates,
  resolvePlan,
} from "@/lib/payments/pricing";
import { strapiWriteToken } from "@/lib/payments/strapi-token";
import type { CheckoutConfig, PaymentReceipt, VerifyResult } from "@/lib/payments/types";
import { CATEGORY_TO_PLAN_TYPE } from "@/lib/plan-intent";
import { assignBatchToEnrollee } from "@/lib/services/batch.service";
import { updateEnrollmentPayment } from "@/lib/services/enrollment.service";
import {
  createPaymentDuesBatch,
  fetchPaymentDueById,
  fetchPaymentDuesByUser,
  markPaymentDueAsPaid,
  type PaymentDueData,
} from "@/lib/services/payment-due.service";
import {
  ONLINE_PAYMENT_PLANS,
  POST_SECONDARY_PAYMENT_PLANS,
  SIWES_PAYMENT_PLANS,
} from "@/lib/payment-plans";
import { createPayment, fetchPaymentByReference } from "@/lib/services/payment.service";
import { generatePaymentReference } from "@/lib/services/paystack.service";
import { generatePaymentDues } from "@/lib/utils/installment-calculator";

const REFERENCE_PATTERN = /^[A-Za-z0-9._=-]{6,100}$/;

/* ======================= Start checkout ======================= */

export async function startPlanCheckoutAction(input: {
  category: unknown;
  tier: unknown;
}): Promise<{ ok: true; checkout: CheckoutConfig } | { ok: false; message: string }> {
  const { user, token } = await getAuthUser();
  if (!user || !token) return { ok: false, message: "Your session has expired. Please log in again." };

  if (!isPlanCategory(input.category) || !isPlanTier(input.tier)) {
    return { ok: false, message: "Please choose a plan to continue." };
  }
  const plan = resolvePlan(input.category, input.tier);
  if (!plan) return { ok: false, message: "That plan isn't available. Please choose another one." };

  const subaccount = process.env.PAYSTACK_SUBACCOUNT_CODE?.trim();
  if (!subaccount) {
    console.error("[checkout] PAYSTACK_SUBACCOUNT_CODE is not set; checkout blocked.");
    return {
      ok: false,
      message: "Online payment is temporarily unavailable. Please try again later or contact support.",
    };
  }

  let enrollment;
  try {
    enrollment = await fetchOwnEnrollment(user.id, token);
  } catch (error) {
    console.error("[checkout] enrollment lookup", error);
    return { ok: false, message: "We couldn't reach the server. Check your connection and try again." };
  }
  if (!enrollment) return { ok: false, message: "Please complete your application before choosing a plan." };
  if (enrollment.isPaymentDone) {
    return { ok: false, message: "Your enrolment is already paid. Go to your dashboard to continue." };
  }

  // Remembered on this device so a payment that never returns to our page can be confirmed later
  const reference = generatePaymentReference();
  await setPendingReference(user.id, reference);

  return {
    ok: true,
    checkout: {
      reference,
      email: user.email,
      amount: expectedFirstChargeKobo(plan),
      currency: "NGN",
      subaccount,
      channels: ["card"],
      metadata: {
        userId: user.id,
        enrollmentDocumentId: enrollment.documentId,
        category: input.category,
        tier: input.tier,
        instalment: 1,
        custom_fields: [{ display_name: "Plan", variable_name: "plan", value: plan.name }],
      },
    },
  };
}

/* ======================= Start instalment checkout ======================= */

/** Allowed instalment amounts for a plan id, from payment-plans.ts (all categories using that id). */
function allowedInstalmentAmounts(planId: string): number[] {
  return [ONLINE_PAYMENT_PLANS, SIWES_PAYMENT_PLANS, POST_SECONDARY_PAYMENT_PLANS]
    .flatMap((plans) => Object.values(plans))
    .filter((p) => p.id === planId && p.installments.count > 1)
    .map((p) => p.installments.subsequentPayment);
}

function isValidDueAmount(due: PaymentDueData): boolean {
  return allowedInstalmentAmounts(due.planId).includes(Number(due.dueAmount));
}

/** The student's pending dues, earliest first. */
async function pendingDues(userId: number, token: string): Promise<PaymentDueData[]> {
  const dues = await fetchPaymentDuesByUser(userId, token);
  return dues
    .filter((d) => d.status === "pending" || d.status === "overdue")
    .sort((a, b) => a.installmentNumber - b.installmentNumber || +new Date(a.dueDate) - +new Date(b.dueDate));
}

export async function startInstalmentCheckoutAction(
  dueDocumentId: unknown
): Promise<{ ok: true; checkout: CheckoutConfig } | { ok: false; message: string }> {
  const { user, token } = await getAuthUser();
  if (!user || !token) return { ok: false, message: "Your session has expired. Please log in again." };
  if (typeof dueDocumentId !== "string" || !dueDocumentId) {
    return { ok: false, message: "Please choose an instalment to pay." };
  }

  const subaccount = process.env.PAYSTACK_SUBACCOUNT_CODE?.trim();
  if (!subaccount) {
    console.error("[checkout] PAYSTACK_SUBACCOUNT_CODE is not set; checkout blocked.");
    return { ok: false, message: "Online payment is temporarily unavailable. Please try again later or contact support." };
  }

  const readToken = strapiWriteToken(token);
  let due: PaymentDueData | null;
  let enrollment;
  let pending: PaymentDueData[];
  try {
    [due, enrollment, pending] = await Promise.all([
      fetchPaymentDueById(dueDocumentId, readToken),
      fetchOwnEnrollment(user.id, token),
      pendingDues(user.id, readToken),
    ]);
  } catch (error) {
    console.error("[instalment checkout] lookup", error);
    return { ok: false, message: "We couldn't reach the server. Check your connection and try again." };
  }

  // Must be this student's own pending due
  if (!due || !enrollment || String(due.userDocumentId) !== String(user.id) || due.enrollmentDocumentId !== enrollment.documentId) {
    return { ok: false, message: "We couldn't find that instalment on your account." };
  }
  if (due.status === "paid") return { ok: false, message: "This instalment is already paid." };
  if (due.status === "cancelled") return { ok: false, message: "This instalment was cancelled. Contact support if you think that's wrong." };
  // Only the earliest pending instalment can be paid
  if (pending[0]?.documentId !== due.documentId) {
    return { ok: false, message: `Please pay instalment ${pending[0]?.installmentNumber ?? ""} first.`.replace("  ", " ") };
  }
  if (!isValidDueAmount(due)) {
    console.error("[instalment checkout] due amount doesn't match payment-plans.ts", due.documentId, due.dueAmount);
    return {
      ok: false,
      message: "This instalment's amount doesn't match your plan. Please contact support before paying.",
    };
  }

  const reference = generatePaymentReference();
  await setPendingReference(user.id, reference);

  return {
    ok: true,
    checkout: {
      reference,
      email: user.email,
      amount: Number(due.dueAmount) + PLATFORM_FEE_KOBO,
      currency: "NGN",
      subaccount,
      channels: ["card"],
      metadata: {
        type: "instalment",
        userId: user.id,
        enrollmentDocumentId: enrollment.documentId,
        dueDocumentId: due.documentId,
        planId: due.planId,
        instalment: due.installmentNumber,
        custom_fields: [
          { display_name: "Plan", variable_name: "plan", value: `${due.planName} - Installment ${due.installmentNumber}` },
        ],
      },
    },
  };
}

/* ======================= Verify payment ======================= */

// One verification per reference at a time on this server (covers double clicks,
// Strict Mode and quick reloads). Cross-instance races need the Strapi unique index —
// see BACKEND_TODO.md.
const inFlight = new Map<string, Promise<VerifyResult>>();

export async function verifyPlanPaymentAction(reference: string): Promise<VerifyResult> {
  const { user, token } = await getAuthUser();
  if (!user || !token) return { state: "unauthenticated", reference };
  if (typeof reference !== "string" || !REFERENCE_PATTERN.test(reference)) {
    return { state: "not_found", reference: String(reference ?? "") };
  }

  let job = inFlight.get(reference);
  if (!job) {
    job = runVerification(user, token, reference).finally(() => inFlight.delete(reference));
    inFlight.set(reference, job);
  }
  const result = await job;
  if (DEFINITE_STATES.has(result.state)) {
    const pending = await readPendingReference(user.id);
    if (pending.reference === reference) await clearPendingReference();
  }
  return result;
}

/** Paystack has given a final answer for the reference (no point checking it again). */
const DEFINITE_STATES = new Set<VerifyResult["state"]>(["success", "failed", "not_found", "mismatch", "duplicate"]);

export type PendingPaymentCheck =
  | { state: "none" }
  /** Paystack is still processing, or we couldn't confirm yet: show a small notice with Refresh. */
  | { state: "confirming" }
  /** A definite result the student needs to see (paid, or needs support): open the result page. */
  | { state: "show"; reference: string };

/**
 * Re-checks the last checkout started on this device (cookie set by the checkout actions).
 * Uses the same verification as the result page, so all the same checks apply: Paystack is
 * asked, the payment must belong to this student, and recording is idempotent.
 */
export async function checkPendingPaymentAction(): Promise<PendingPaymentCheck> {
  const { user, token } = await getAuthUser();
  if (!user || !token) return { state: "none" };

  const { reference, stale } = await readPendingReference(user.id);
  if (stale) {
    await clearPendingReference();
    return { state: "none" };
  }
  if (!reference) return { state: "none" };

  const result = await verifyPlanPaymentAction(reference);
  switch (result.state) {
    case "success":
    case "mismatch":
    case "duplicate":
      return { state: "show", reference };
    case "pending":
    case "network_error":
    case "error":
      return { state: "confirming" };
    default:
      // failed / abandoned / not found: cookie already cleared, nothing to show
      return { state: "none" };
  }
}

type User = { id: number; username: string; email: string };

async function runVerification(user: User, token: string, reference: string): Promise<VerifyResult> {
  // 1. Ask Paystack (secret key, server only)
  const verified = await verifyPaystackTransaction(reference);
  if (verified.kind === "config") {
    console.error("[verify] Paystack secret key missing or rejected");
    return { state: "error", reference, message: "We couldn't confirm payments right now. Please try again shortly." };
  }
  if (verified.kind === "network") return { state: "network_error", reference };
  if (verified.kind === "not_found") return { state: "not_found", reference };

  const tx = verified.data;
  if (["failed", "abandoned", "reversed"].includes(tx.status)) {
    return { state: "failed", reference, cancelled: tx.status === "abandoned" };
  }
  if (tx.status !== "success") return { state: "pending", reference };

  // 2. It must belong to this student and their enrollment
  const meta = readMetadata(tx.metadata);
  if (String(meta.userId ?? "") !== String(user.id)) return { state: "not_found", reference };

  let enrollment;
  try {
    enrollment = await fetchOwnEnrollment(user.id, token);
  } catch (error) {
    console.error("[verify] enrollment lookup", error);
    return { state: "network_error", reference };
  }
  if (!enrollment || enrollment.documentId !== meta.enrollmentDocumentId) {
    return { state: "not_found", reference };
  }

  if (meta.type === "instalment") {
    return runInstalmentVerification(user, token, reference, tx, meta, enrollment.documentId);
  }

  // 3. Amount and currency must match the plan from payment-plans.ts (+ fee)
  const category = meta.category;
  const tier = meta.tier;
  const plan = isPlanCategory(category) && isPlanTier(tier) ? resolvePlan(category, tier) : null;
  if (!plan || !isPlanCategory(category) || !isPlanTier(tier)) {
    await logMismatch(user, reference, "unknown plan in payment metadata", { metadata: meta, amount: tx.amount });
    return { state: "mismatch", reference };
  }
  const expected = expectedFirstChargeKobo(plan);
  if (tx.currency !== "NGN" || tx.amount !== expected) {
    await logMismatch(user, reference, "amount or currency mismatch", {
      expectedKobo: expected,
      paidKobo: tx.amount,
      currency: tx.currency,
      planId: plan.id,
      category,
    });
    return { state: "mismatch", reference };
  }

  const writeToken = strapiWriteToken(token);
  const paidAt = tx.paid_at ? new Date(tx.paid_at) : new Date();
  const amountNaira = tx.amount / 100;

  const receipt = (batchName: string | null, nextPaymentDate: string | null): PaymentReceipt => ({
    reference,
    planName: plan.name,
    categoryLabel: CATEGORY_LABELS[category],
    amountKobo: tx.amount,
    paidAt: paidAt.toISOString(),
    batchName,
    customerCode: tx.customer?.customer_code ?? null,
    email: user.email,
    totalInstalments: plan.installments.count,
    nextPaymentDate: plan.installments.count > 1 ? nextPaymentDate : null,
  });

  // 4. Idempotent: already recorded → nothing to do
  try {
    const existing = await fetchPaymentByReference(reference, writeToken);
    if (existing) {
      return { state: "success", receipt: receipt(enrollment.batchName, existing.nextPaymentDate ?? null) };
    }
  } catch (error) {
    console.error("[verify] payment lookup", error);
    return { state: "network_error", reference };
  }

  // 5a. Mark paid + batch (skip if an earlier attempt already did it: keep that batch)
  let batchName = enrollment.batchName;
  if (!enrollment.isPaymentDone) {
    const assignment = await assignBatchToEnrollee(writeToken);
    batchName = assignment.batchName;
    const marked = await updateEnrollmentPayment(enrollment.documentId, true, writeToken, batchName);
    if (!marked.success) {
      console.error("[verify] mark paid failed", marked.message);
      return {
        state: "error",
        reference,
        message:
          "Your payment was received, but we couldn't finish setting up your enrolment. Please try again in a moment.",
      };
    }
  }

  // 5b. Payment record + audit log
  const { expiryDate, nextPaymentDate } = planDates(category, tier, paidAt);
  let paymentDocumentId: string;
  try {
    const created = await createPayment(
      {
        userDocumentId: user.id.toString(),
        enrollmentDocumentId: enrollment.documentId,
        paymentMode: "Online",
        month: paidAt.toLocaleString("en-US", { month: "long", timeZone: "Africa/Lagos" }),
        year: Number(paidAt.toLocaleString("en-US", { year: "numeric", timeZone: "Africa/Lagos" })),
        amount: amountNaira,
        emailAddress: user.email,
        paymentDate: paidAt.toISOString(),
        reference,
        planId: plan.id,
        planName: plan.name,
        planAmount: amountNaira,
        planDiscount: plan.discount,
        expiryDate: expiryDate.toISOString(),
        nextPaymentDate: nextPaymentDate.toISOString(),
      },
      writeToken
    );
    paymentDocumentId = created.documentId;
  } catch (error) {
    console.error("[verify] create payment failed", error);
    return {
      state: "error",
      reference,
      message: "Your payment was received, but we couldn't save your receipt. Please try again in a moment.",
    };
  }

  await logPaymentCompleted(user.username, amountNaira, plan.name, paymentDocumentId, {
    paymentMode: "Online",
    planId: plan.id,
    category,
    reference,
    enrollmentId: enrollment.documentId,
  });

  // 5c. Instalment dues (not fatal, as before)
  if (plan.installments.count > 1) {
    try {
      const dues = generatePaymentDues({
        planId: plan.id,
        planType: CATEGORY_TO_PLAN_TYPE[category],
        userDocumentId: user.id.toString(),
        enrollmentDocumentId: enrollment.documentId,
        parentPaymentDocumentId: paymentDocumentId,
        emailAddress: user.email,
        startDate: paidAt,
        skipFirstInstallment: true,
      });
      if (dues.length) await createPaymentDuesBatch(dues, writeToken);
    } catch (error) {
      console.error("[verify] creating payment dues failed", error);
    }
  }

  // Paid category differs from the application category → leave a note for admins
  const applied = enrollment.currentEducationLevel;
  const appliedCategory = applied ? APPLICATION_TO_PLAN_CATEGORY[applied] : undefined;
  if (appliedCategory && appliedCategory !== category) {
    await logAuditAction({
      action: "update",
      entityType: "enrollment",
      entityId: enrollment.documentId,
      description: `category mismatch: applied ${applied}, paid ${CATEGORY_LABELS[category]}`,
      severity: "warning",
      metadata: { reference, appliedCategory: applied, paidCategory: category, planId: plan.id },
    });
  }

  revalidatePath("/dashboard");
  return { state: "success", receipt: receipt(batchName, nextPaymentDate.toISOString()) };
}

/**
 * Instalment payments: Paystack already confirmed success, NGN-check below, and the
 * payment belongs to this student. Order: payment record + audit log, then mark the due paid
 * (so the due stores the payment's documentId). Idempotent per reference.
 */
async function runInstalmentVerification(
  user: User,
  token: string,
  reference: string,
  tx: PaystackTransaction,
  meta: Record<string, unknown>,
  enrollmentDocumentId: string
): Promise<VerifyResult> {
  const writeToken = strapiWriteToken(token);
  const dueId = typeof meta.dueDocumentId === "string" ? meta.dueDocumentId : "";

  let due: PaymentDueData | null;
  try {
    due = dueId ? await fetchPaymentDueById(dueId, writeToken) : null;
  } catch (error) {
    console.error("[verify instalment] due lookup", error);
    return { state: "network_error", reference };
  }
  if (!due || String(due.userDocumentId) !== String(user.id) || due.enrollmentDocumentId !== enrollmentDocumentId) {
    return { state: "not_found", reference };
  }

  const expected = Number(due.dueAmount) + PLATFORM_FEE_KOBO;
  if (!isValidDueAmount(due) || tx.currency !== "NGN" || tx.amount !== expected) {
    await logMismatch(user, reference, "instalment amount or currency mismatch", {
      expectedKobo: expected,
      paidKobo: tx.amount,
      currency: tx.currency,
      dueDocumentId: due.documentId,
      planId: due.planId,
    });
    return { state: "mismatch", reference };
  }

  const paidAt = tx.paid_at ? new Date(tx.paid_at) : new Date();
  const amountNaira = tx.amount / 100;

  const receipt = async (): Promise<PaymentReceipt> => {
    let next: PaymentDueData | undefined;
    try {
      next = (await pendingDues(user.id, writeToken)).find((d) => d.documentId !== due!.documentId);
    } catch {
      next = undefined;
    }
    return {
      reference,
      planName: due!.planName,
      categoryLabel: `Instalment ${due!.installmentNumber} of ${due!.totalInstallments}`,
      amountKobo: tx.amount,
      paidAt: paidAt.toISOString(),
      batchName: null,
      customerCode: tx.customer?.customer_code ?? null,
      email: user.email,
      totalInstalments: due!.totalInstallments,
      nextPaymentDate: next?.dueDate ?? null,
      instalmentNumber: due!.installmentNumber,
    };
  };

  const markDuePaid = (paymentDocumentId: string) =>
    markPaymentDueAsPaid(
      due!.documentId,
      { paidAmount: amountNaira, paidDate: paidAt.toISOString(), paymentReference: reference, paymentDocumentId },
      writeToken
    );

  // Idempotent: already recorded → repair the due if an earlier attempt stopped half-way
  let existing;
  try {
    existing = await fetchPaymentByReference(reference, writeToken);
  } catch (error) {
    console.error("[verify instalment] payment lookup", error);
    return { state: "network_error", reference };
  }
  if (existing) {
    if (due.status !== "paid") {
      try {
        await markDuePaid(existing.documentId);
      } catch (error) {
        console.error("[verify instalment] repair due", error);
        return { state: "error", reference, message: "Your payment was received, but we couldn't update your instalment. Please try again in a moment." };
      }
    }
    return { state: "success", receipt: await receipt() };
  }

  // Already paid with a different reference → record the money, flag for a refund
  const alreadyPaid = due.status === "paid" && due.paymentReference && due.paymentReference !== reference;

  let paymentDocumentId: string;
  try {
    const created = await createPayment(
      {
        userDocumentId: user.id.toString(),
        enrollmentDocumentId,
        paymentMode: "Online",
        month: paidAt.toLocaleString("en-US", { month: "long", timeZone: "Africa/Lagos" }),
        year: Number(paidAt.toLocaleString("en-US", { year: "numeric", timeZone: "Africa/Lagos" })),
        amount: amountNaira,
        emailAddress: user.email,
        paymentDate: paidAt.toISOString(),
        reference,
        planId: due.planId,
        planName: `${due.planName} - Installment ${due.installmentNumber}`,
        planAmount: amountNaira,
        planDiscount: 0,
      },
      writeToken
    );
    paymentDocumentId = created.documentId;
  } catch (error) {
    console.error("[verify instalment] create payment failed", error);
    return { state: "error", reference, message: "Your payment was received, but we couldn't save your receipt. Please try again in a moment." };
  }

  await logPaymentCompleted(user.username, amountNaira, `${due.planName} - Installment ${due.installmentNumber}`, paymentDocumentId, {
    paymentMode: "Online",
    planId: due.planId,
    reference,
    dueDocumentId: due.documentId,
    enrollmentId: enrollmentDocumentId,
  });

  if (alreadyPaid) {
    await logAuditAction({
      action: "update",
      entityType: "payment",
      entityId: paymentDocumentId,
      description: `Duplicate payment: instalment ${due.installmentNumber} was already paid (${due.paymentReference}); ${reference} needs a refund`,
      severity: "critical",
      metadata: { reference, previousReference: due.paymentReference, dueDocumentId: due.documentId },
    });
    return { state: "duplicate", reference };
  }

  try {
    await markDuePaid(paymentDocumentId);
  } catch (error) {
    console.error("[verify instalment] mark due paid failed", error);
    return { state: "error", reference, message: "Your payment was received, but we couldn't update your instalment. Please try again in a moment." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/payments");
  return { state: "success", receipt: await receipt() };
}

async function logMismatch(user: User, reference: string, reason: string, details: Record<string, unknown>) {
  console.error(`[verify] ${reason}`, reference, details);
  await logAuditAction({
    action: "update",
    entityType: "payment",
    entityId: reference,
    description: `Payment ${reference} not recorded: ${reason}`,
    severity: "critical",
    metadata: { reference, ...details, userId: user.id },
  });
}
