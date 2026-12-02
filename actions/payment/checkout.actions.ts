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
import { readMetadata, verifyPaystackTransaction } from "@/lib/payments/paystack-server";
import {
  APPLICATION_TO_PLAN_CATEGORY,
  CATEGORY_LABELS,
  expectedFirstChargeKobo,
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
import { createPaymentDuesBatch } from "@/lib/services/payment-due.service";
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

  return {
    ok: true,
    checkout: {
      reference: generatePaymentReference(),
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

  const running = inFlight.get(reference);
  if (running) return running;

  const job = runVerification(user, token, reference).finally(() => inFlight.delete(reference));
  inFlight.set(reference, job);
  return job;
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
