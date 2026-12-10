/**
 * The plan a visitor picked on the landing page, carried through
 * /register → /login → /applicationLanding → /onboarding → /payment as query params
 * (?plan=gold&category=online) so the plan step opens on their choice.
 */
export const PLAN_TIERS = ["gold", "silver", "bronze"] as const;
import type { PlanType } from "@/lib/payment-plans";
import { GRADUATE_PLANS_ENABLED } from "@/lib/config/features";

export const PLAN_CATEGORIES = ["online", "siwes", "post-secondary", "graduate"] as const;

export type PlanTier = (typeof PLAN_TIERS)[number];
export type PlanCategory = (typeof PLAN_CATEGORIES)[number];
export type PlanIntent = { plan?: PlanTier; category?: PlanCategory };

/** Maps the URL category to the planType used by lib/payment-plans.ts. */
export const CATEGORY_TO_PLAN_TYPE = {
  online: "online",
  siwes: "siwes",
  "post-secondary": "postSecondary",
  graduate: "graduate",
} as const satisfies Record<PlanCategory, PlanType>;

/** Whether a category can be offered right now (Graduate sits behind its own switch). */
export function isCategoryOffered(category: PlanCategory): boolean {
  return category !== "graduate" || GRADUATE_PLANS_ENABLED;
}

type ParamSource =
  | URLSearchParams
  | { get(name: string): string | null }
  | Record<string, string | string[] | undefined>;

function read(source: ParamSource, key: string): string | undefined {
  if (typeof (source as URLSearchParams).get === "function") {
    return (source as URLSearchParams).get(key) ?? undefined;
  }
  const value = (source as Record<string, string | string[] | undefined>)[key];
  return Array.isArray(value) ? value[0] : value;
}

function isOneOf<T extends string>(list: readonly T[], value: string | undefined): value is T {
  return value !== undefined && (list as readonly string[]).includes(value);
}

/** Reads and validates plan/category; anything unknown is dropped. */
export function parsePlanIntent(source: ParamSource | null | undefined): PlanIntent {
  if (!source) return {};
  const plan = read(source, "plan")?.toLowerCase();
  const category = read(source, "category")?.toLowerCase();
  return {
    ...(isOneOf(PLAN_TIERS, plan) ? { plan } : {}),
    ...(isOneOf(PLAN_CATEGORIES, category) && isCategoryOffered(category) ? { category } : {}),
  };
}

/** Appends ?plan=…&category=… to a path (nothing if the intent is empty). */
export function withPlanIntent(path: string, intent: PlanIntent): string {
  const params = new URLSearchParams();
  if (intent.plan) params.set("plan", intent.plan);
  if (intent.category) params.set("category", intent.category);
  const query = params.toString();
  if (!query) return path;
  return `${path}${path.includes("?") ? "&" : "?"}${query}`;
}
