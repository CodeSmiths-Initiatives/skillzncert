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
