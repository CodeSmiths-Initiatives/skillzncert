import "server-only";
import { PLAN_CATEGORY_INFO } from "@/lib/landing/plans";
import { PLATFORM_FEE_KOBO } from "@/lib/payments/pricing";
import type { PlanCategory, PlanTier } from "@/lib/plan-intent";
import { strapi } from "./strapi";

/**
 * Payment settings editor: a DRAFT saved in Strapi (/api/payment-setting, staff only).
 * The REAL prices still come from lib/payment-plans.ts and the fee from PLATFORM_FEE_KOBO;
 * this draft never affects checkout. Wiring checkout to it is a separate, finance-approved step.
 */
export type PlanSetting = {
  category: PlanCategory;
  tier: PlanTier;
  name: string;
  amountKobo: number;
  instalments: number;
  firstKobo: number;
  subsequentKobo: number;
  intervalMonths: number;
  active: boolean;
};

export type PaymentSettings = { feeKobo: number; plans: PlanSetting[]; savedAt: string | null };

export function livePaymentSettings(): PaymentSettings {
  return {
    feeKobo: PLATFORM_FEE_KOBO,
    savedAt: null,
    plans: PLAN_CATEGORY_INFO.flatMap((c) =>
      c.plans.map(({ tier, config }) => ({
        category: c.category,
        tier,
        name: config.name,
        amountKobo: config.amount,
        instalments: config.installments.count,
        firstKobo: config.installments.firstPayment,
        subsequentKobo: config.installments.subsequentPayment,
        intervalMonths: config.installments.intervalMonths,
        active: true,
      }))
    ),
  };
}

export async function fetchPaymentSettingsDraft(token: string): Promise<PaymentSettings> {
  const json = await strapi<{ data: { feeKobo?: number | null; plans?: PlanSetting[] | null; savedAt?: string | null } | null }>(
    token,
    "/payment-setting"
  ).catch((error) => {
    // Never saved yet: start from the live prices
    if (error?.status === 404) return { data: null };
    throw error;
  });
  const d = json?.data;
  if (!d?.plans?.length) return livePaymentSettings();
  return { feeKobo: d.feeKobo ?? PLATFORM_FEE_KOBO, plans: d.plans, savedAt: d.savedAt ?? null };
}

export async function savePaymentSettingsDraft(token: string, draft: PaymentSettings): Promise<PaymentSettings> {
  const json = await strapi<{ data: { feeKobo: number; plans: PlanSetting[]; savedAt: string } }>(token, "/payment-setting", {
    method: "PUT",
    body: { data: { feeKobo: draft.feeKobo, plans: draft.plans } },
  });
  return { feeKobo: json.data.feeKobo, plans: json.data.plans, savedAt: json.data.savedAt };
}
