/**
 * Payments recorded by an admin outside Paystack (cash, bank transfer, POS, cheque).
 * Shared by the record-payment form and its server action. Amounts always come from
 * lib/payment-plans.ts (via pricing.ts) and the stored dues; the admin never types one.
 * All amounts are in kobo.
 */
import { CATEGORY_LABELS, PLATFORM_FEE_KOBO, resolvePlan } from "./pricing";
import { isCategoryOffered, type PlanCategory, type PlanTier } from "@/lib/plan-intent";

/**
 * Processing fee added for each instalment a manual payment covers (same as online:
 * every instalment charge carries the fee). Change it here only.
 */
export const MANUAL_FEE_PER_INSTALMENT_KOBO = PLATFORM_FEE_KOBO;

export const MANUAL_METHODS = [
  { value: "Cash", code: "CASH", refLabel: "Receipt / teller no.", refNoun: "receipt or teller number", refRequired: false, placeholder: "e.g. TLR-004512" },
  { value: "Bank transfer", code: "BANK", refLabel: "Transfer reference", refNoun: "transfer reference", refRequired: true, placeholder: "e.g. FBN2026120812345" },
  { value: "POS", code: "POS", refLabel: "POS transaction ID", refNoun: "POS transaction ID", refRequired: true, placeholder: "e.g. 000123456789" },
  { value: "Cheque", code: "CHQ", refLabel: "Cheque number", refNoun: "cheque number", refRequired: true, placeholder: "e.g. 00012345" },
] as const;

export type ManualMethod = (typeof MANUAL_METHODS)[number]["value"];

export function methodInfo(method: string) {
  return MANUAL_METHODS.find((m) => m.value === method) ?? null;
}

/** Shown when STRAPI_API_TOKEN isn't set: manual payments never write with an admin's own token. */
export const MANUAL_PAYMENTS_UNAVAILABLE = "Manual payments aren't available yet. Ask the administrator to finish setup.";

export const CHANNEL_REF_MIN = 4;
export const CHANNEL_REF_MAX = 40;
export const NOTE_MAX = 120;
/** Letters, digits, spaces and - / . _ # (what tellers, transfer refs and cheque numbers use). */
export const CHANNEL_REF_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 \-/._#]*$/;

/** Manual references never start with Paystack's "TRAN" prefix: SNC-CASH-20261208-7K2QX9. */
export const MANUAL_REFERENCE_PATTERN = /^SNC-(CASH|BANK|POS|CHQ)-\d{8}-[A-Z0-9]{6}$/;

/** "YYYY-MM-DD" for a date in Lagos time. */
export function lagosYmd(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export type ManualQuote = {
  planName: string;
  label: string;
  /** Plan or instalment amount, without the fee. */
  amountKobo: number;
  feeKobo: number;
  totalKobo: number;
  /** Instalments this payment covers. */
  instalments: number;
};

/** A new plan: first instalment, or the whole plan when `full` (or a one-time plan). */
export function quoteNewPlan(category: PlanCategory, tier: PlanTier, full: boolean): ManualQuote | null {
  const plan = resolvePlan(category, tier);
  if (!plan) return null;
  const parts = plan.installments.count;
  const covers = parts === 1 || full ? parts : 1;
  const amountKobo =
    covers === parts ? plan.installments.firstPayment + plan.installments.subsequentPayment * (parts - 1) : plan.installments.firstPayment;
  const feeKobo = MANUAL_FEE_PER_INSTALMENT_KOBO * covers;
  return {
    planName: plan.name,
    label: parts === 1 ? "Full payment" : covers === parts ? `Full payment (all ${parts} instalments)` : `Instalment 1 of ${parts}`,
    amountKobo,
    feeKobo,
    totalKobo: amountKobo + feeKobo,
    instalments: covers,
  };
}

export type QuotableDue = { planName: string; installmentNumber: number; totalInstallments: number; dueAmount: number };

/** The next `count` open instalments (already sorted earliest first). */
export function quoteDues(dues: QuotableDue[], count: number): ManualQuote | null {
  const chosen = dues.slice(0, count);
  if (!chosen.length || count < 1 || count > dues.length) return null;
  const amountKobo = chosen.reduce((sum, d) => sum + Number(d.dueAmount), 0);
  const feeKobo = MANUAL_FEE_PER_INSTALMENT_KOBO * chosen.length;
  const first = chosen[0];
  const last = chosen[chosen.length - 1];
  return {
    planName: first.planName,
    label:
      chosen.length === 1
        ? `Instalment ${first.installmentNumber} of ${first.totalInstallments}`
        : `Instalments ${first.installmentNumber}–${last.installmentNumber} of ${first.totalInstallments}`,
    amountKobo,
    feeKobo,
    totalKobo: amountKobo + feeKobo,
    instalments: chosen.length,
  };
}

/* ---------- What the form shows for one student ---------- */

export type ManualDue = QuotableDue & { documentId: string; dueDate: string; overdue: boolean };

export type ManualPlanOption = {
  category: PlanCategory;
  categoryLabel: string;
  tiers: { tier: PlanTier; name: string; instalmentKobo: number; parts: number }[];
};

export type ManualPaymentContext = {
  enrollmentDocumentId: string;
  name: string;
  email: string;
  isPaymentDone: boolean;
  batchName: string | null;
  /** new: no plan yet · instalments: open dues · done: nothing left to pay */
  mode: "new" | "instalments" | "done";
  defaultCategory: PlanCategory;
  dues: ManualDue[];
  /** Plan name and instalments paid, for the "done" and "instalments" summaries. */
  planName: string | null;
  paidInstalments: number;
  totalInstallments: number;
  today: string;
};

export function planOptions(): ManualPlanOption[] {
  return (Object.keys(CATEGORY_LABELS) as PlanCategory[]).filter(isCategoryOffered).map((category) => ({
    category,
    categoryLabel: CATEGORY_LABELS[category],
    tiers: (["gold", "silver", "bronze"] as PlanTier[]).flatMap((tier) => {
      const plan = resolvePlan(category, tier);
      return plan ? [{ tier, name: plan.name, instalmentKobo: plan.installments.firstPayment, parts: plan.installments.count }] : [];
    }),
  }));
}

export type RecordManualPaymentInput = {
  enrollmentDocumentId: string;
  /** Generated when the form opens; a repeat submit with the same token returns the first result. */
  submitToken: string;
  kind: "new" | "instalments";
  category?: PlanCategory;
  tier?: PlanTier;
  full?: boolean;
  /** For instalments: the open dues the admin saw, earliest first (must still be the next ones). */
  dueDocumentIds?: string[];
  method: ManualMethod;
  channelReference?: string;
  receivedOn: string;
  note?: string;
};

export type ManualPaymentReceipt = {
  paymentDocumentId: string;
  reference: string;
  studentName: string;
  studentEmail: string;
  planName: string;
  label: string;
  method: ManualMethod;
  totalKobo: number;
  paidAt: string;
  batchName: string | null;
};
