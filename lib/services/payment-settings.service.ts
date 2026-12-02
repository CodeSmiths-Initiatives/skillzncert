import "server-only";
/* eslint-disable @typescript-eslint/no-unused-vars -- mock services keep the real call signature (token) */
import { PLAN_CATEGORY_INFO } from "@/lib/landing/plans";
import { PLATFORM_FEE_KOBO } from "@/lib/payments/pricing";
import type { PlanCategory, PlanTier } from "@/lib/plan-intent";
import { sharedStore } from "./mock-store";

/**
 * MOCK — payment settings editor. The REAL prices come from lib/payment-plans.ts and the
 * fee from PLATFORM_FEE_KOBO; this draft never affects checkout. Future Strapi:
 * `plan` collection + `payment-setting` single type (see BACKEND_TODO.md).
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

export async function fetchPaymentSettingsDraft(_token: string): Promise<PaymentSettings> {
  return structuredClone(sharedStore("payment-settings", livePaymentSettings));
}

export async function savePaymentSettingsDraft(_token: string, draft: PaymentSettings): Promise<PaymentSettings> {
  const store = sharedStore("payment-settings", livePaymentSettings);
  Object.assign(store, structuredClone(draft), { savedAt: new Date().toISOString() });
  return structuredClone(store);
}
