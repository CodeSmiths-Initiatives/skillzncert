import { notFound } from "next/navigation";

/**
 * Feature flag for everything built frontend-first with mock services
 * (announcements, batch change requests, hybrid days, free data, referrals,
 * support tickets, revenue sharing, payment settings, dashboard instalments, dark mode).
 *
 * Off by default. Set NEXT_PUBLIC_ENABLE_NEW_FEATURES=true to turn it on.
 * NEXT_PUBLIC_ values are inlined at build time, so a rebuild is needed after changing it.
 */
export const NEW_FEATURES_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_NEW_FEATURES === "true";

/** Call at the top of a page/layout that belongs to a new feature. */
export function requireNewFeatures(): void {
  if (!NEW_FEATURES_ENABLED) notFound();
}

/**
 * Admin tools that need backend setup before they're safe on the live site:
 * "Record payment" (payments page and the enrollee Payment tab) and "Add enrollee".
 * Turn on only after the server token, sign-up settings and live email are confirmed
 * (see "Live setup" in BACKEND_TODO.md). Edit profile is not behind this switch.
 *
 * Off by default. Set NEXT_PUBLIC_ENABLE_ADMIN_TOOLS=true to turn it on (rebuild needed).
 */
export const ADMIN_TOOLS_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_ADMIN_TOOLS === "true";

/** Shown when one of those tools is called while the switch is off. */
export const ADMIN_TOOLS_OFF =
  "Recording payments and adding enrollees aren't switched on yet. Ask the administrator to finish setup.";

/**
 * Graduate payment category (plans gold-graduate / silver-graduate / bronze-graduate).
 * Strapi's payment.planId and payment-due.planId enumerations must include those ids first,
 * or a Graduate payment would be charged on Paystack and then rejected by Strapi.
 * Turn on only after that change is deployed (BACKEND_TODO.md, "Live setup").
 *
 * Off by default. Set NEXT_PUBLIC_ENABLE_GRADUATE_PLANS=true to turn it on (rebuild needed).
 */
export const GRADUATE_PLANS_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_GRADUATE_PLANS === "true";

/** Shown when a Graduate plan is requested while the switch is off. */
export const GRADUATE_PLANS_OFF = "Graduate plans aren't available yet. Please choose another category or contact us.";

/**
 * Finance tools: Revenue sharing and Payment settings. Shown only when this AND
 * NEXT_PUBLIC_ENABLE_NEW_FEATURES are on. Keep off until finance confirms the partners and
 * percentages (entered in Strapi as Revenue Partners) and the draft prices.
 * Payment settings is a draft editor: checkout keeps charging lib/payment-plans.ts.
 *
 * Off by default. Set NEXT_PUBLIC_ENABLE_FINANCE_TOOLS=true to turn it on (rebuild needed).
 */
export const FINANCE_TOOLS_ENABLED =
  NEW_FEATURES_ENABLED && process.env.NEXT_PUBLIC_ENABLE_FINANCE_TOOLS === "true";

export const FINANCE_TOOLS_OFF = "Revenue sharing and payment settings aren't switched on yet.";

/** Call at the top of the Revenue sharing and Payment settings pages. */
export function requireFinanceTools(): void {
  if (!FINANCE_TOOLS_ENABLED) notFound();
}
