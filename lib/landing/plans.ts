import {
  GRADUATE_PAYMENT_PLANS,
  ONLINE_PAYMENT_PLANS,
  POST_SECONDARY_PAYMENT_PLANS,
  SIWES_PAYMENT_PLANS,
  type PaymentPlanConfig,
} from "@/lib/payment-plans";
import { PLAN_TIERS, isCategoryOffered, type PlanCategory, type PlanTier } from "@/lib/plan-intent";

/** Landing-page view of lib/payment-plans.ts. Prices and features always come from there. */
export type PlanCategoryInfo = {
  category: PlanCategory;
  /** Short, for the four category tabs. */
  tabLabel: string;
  /** Full name, for the plan list's accessible name on /payment. */
  fullLabel: string;
  shortLabel: string;
  feeNote: string;
  footnote: string;
  plans: { tier: PlanTier; config: PaymentPlanConfig }[];
};

function tiers(record: Record<string, PaymentPlanConfig>) {
  return PLAN_TIERS.filter((tier) => record[tier]).map((tier) => ({ tier, config: record[tier] }));
}

const ALL_CATEGORY_INFO: PlanCategoryInfo[] = [
  {
    category: "online",
    tabLabel: "Online Class",
    fullLabel: "Online Class Payment Plan",
    shortLabel: "Online Class",
    feeNote: "Full program fee",
    footnote: "",
    plans: tiers(ONLINE_PAYMENT_PLANS),
  },
  {
    category: "siwes",
    tabLabel: "IT & SIWES",
    fullLabel: "IT & SIWES Payment Plan",
    shortLabel: "IT & SIWES",
    feeNote: "IT & SIWES program fee",
    footnote:
      "For students on Industrial Training (IT) or SIWES placement. Every plan includes CCNA and Cybersecurity Associate exam vouchers, 1 year of after-training support and an exit package.",
    plans: tiers(SIWES_PAYMENT_PLANS),
  },
  {
    category: "post-secondary",
    tabLabel: "Post Secondary",
    fullLabel: "Post Secondary Payment Plan",
    shortLabel: "Post Secondary",
    feeNote: "Post Secondary program fee",
    footnote: "Every Post Secondary plan includes 1 year of after-training support and an exit package.",
    plans: tiers(POST_SECONDARY_PAYMENT_PLANS),
  },
  {
    category: "graduate",
    tabLabel: "Graduate",
    fullLabel: "Graduate Payment Plan",
    shortLabel: "Graduate",
    feeNote: "Graduate program fee",
    footnote:
      "For graduates. Every plan includes CCNA and Cybersecurity Associate exam vouchers, 1 year of after-training support and an exit package.",
    plans: tiers(GRADUATE_PAYMENT_PLANS),
  },
];

/** The categories offered right now (Graduate sits behind NEXT_PUBLIC_ENABLE_GRADUATE_PLANS). */
export const PLAN_CATEGORY_INFO: PlanCategoryInfo[] = ALL_CATEGORY_INFO.filter((c) => isCategoryOffered(c.category));

/** Kobo → "500,000" (whole naira) */
export function formatNaira(kobo: number): string {
  return new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 }).format(Math.round(kobo / 100));
}

export function isStarterPackage(feature: string): boolean {
  return /starter package/i.test(feature);
}

/** "One payment" or "2 payments of ₦275,000, every 6 months". */
export function describeInstalments(plan: PaymentPlanConfig): string {
  const { count, firstPayment, subsequentPayment, intervalMonths } = plan.installments;
  if (count <= 1) return "One payment";
  const same = firstPayment === subsequentPayment;
  const amount = same
    ? `of ₦${formatNaira(firstPayment)}`
    : `(₦${formatNaira(firstPayment)} first)`;
  return `${count} payments ${amount}, every ${intervalMonths} months`;
}

/** Feature strings present in every plan of a category (for "Included in every plan"). */
export function sharedFeatures(info: PlanCategoryInfo): string[] {
  const [first, ...rest] = info.plans;
  if (!first) return [];
  return first.config.features.filter((f) => rest.every((p) => p.config.features.includes(f)));
}

/** All distinct features in a category, in first-seen order (for the compare table). */
export function allFeatures(info: PlanCategoryInfo): string[] {
  const seen = new Set<string>();
  for (const { config } of info.plans) for (const f of config.features) seen.add(f);
  return [...seen];
}

export function tierLabel(tier: PlanTier): string {
  return tier.charAt(0).toUpperCase() + tier.slice(1);
}
