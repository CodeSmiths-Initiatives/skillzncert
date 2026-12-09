import {
  calculateNextPaymentDate,
  calculatePlanExpiryDate,
  getStaticPlanById,
  ONLINE_PAYMENT_PLANS,
  POST_SECONDARY_PAYMENT_PLANS,
  SIWES_PAYMENT_PLANS,
  type PaymentPlanConfig,
} from "@/lib/payment-plans";
import {
  CATEGORY_TO_PLAN_TYPE,
  PLAN_CATEGORIES,
  PLAN_TIERS,
  type PlanCategory,
  type PlanTier,
} from "@/lib/plan-intent";

/**
 * Pricing for plan checkout. Amounts come only from lib/payment-plans.ts (untouched).
 * All amounts are in kobo.
 */

/** Processing fee added to every online plan payment (unchanged from before: ₦2,000). */
export const PLATFORM_FEE_KOBO = 200_000;

export const CATEGORY_LABELS: Record<PlanCategory, string> = {
  online: "Online Class",
  siwes: "IT & SIWES",
  "post-secondary": "Post Secondary",
};

/** Application category (currentEducationLevel) → plan category, for preselection and the mismatch check. */
export const APPLICATION_TO_PLAN_CATEGORY: Record<string, PlanCategory> = {
  Undergraduate: "online",
  "IT & SIWES": "siwes",
  "Post Secondary": "post-secondary",
};

export function isPlanCategory(v: unknown): v is PlanCategory {
  return typeof v === "string" && (PLAN_CATEGORIES as readonly string[]).includes(v);
}

export function isPlanTier(v: unknown): v is PlanTier {
  return typeof v === "string" && (PLAN_TIERS as readonly string[]).includes(v);
}

/** The plan for a category + tier — Post Secondary and SIWES resolve to their own plans. */
export function resolvePlan(category: PlanCategory, tier: PlanTier): PaymentPlanConfig | null {
  return getStaticPlanById(tier, CATEGORY_TO_PLAN_TYPE[category]);
}

/** What the first (or only) payment must charge: first instalment + fee. */
export function expectedFirstChargeKobo(plan: PaymentPlanConfig): number {
  return plan.installments.firstPayment + PLATFORM_FEE_KOBO;
}

/** Plan expiry and next payment date, using the plan's own category (fixes SIWES dates). */
export function planDates(category: PlanCategory, tier: PlanTier, paidAt: Date) {
  const planType = CATEGORY_TO_PLAN_TYPE[category];
  const plan = resolvePlan(category, tier);
  const expiryDate = calculatePlanExpiryDate(tier, paidAt, planType);
  // Single-payment plans: next payment date = expiry date (as before)
  const nextPaymentDate =
    plan && plan.installments.count > 1 ? calculateNextPaymentDate(tier, paidAt, 2, planType) : expiryDate;
  return { expiryDate, nextPaymentDate };
}

/** Allowed instalment amounts for a plan id, from payment-plans.ts (all categories using that id). */
export function allowedInstalmentAmounts(planId: string): number[] {
  return [ONLINE_PAYMENT_PLANS, SIWES_PAYMENT_PLANS, POST_SECONDARY_PAYMENT_PLANS]
    .flatMap((plans) => Object.values(plans))
    .filter((p) => p.id === planId && p.installments.count > 1)
    .map((p) => p.installments.subsequentPayment);
}

/** A stored due's amount must be one of its plan's instalment amounts. */
export function isValidDueAmount(due: { planId: string; dueAmount: number | string }): boolean {
  return allowedInstalmentAmounts(due.planId).includes(Number(due.dueAmount));
}

export function formatNairaFromKobo(kobo: number): string {
  return `₦${new Intl.NumberFormat("en-NG", { maximumFractionDigits: 2 }).format(kobo / 100)}`;
}
