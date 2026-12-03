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
