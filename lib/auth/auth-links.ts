import { withPlanIntent, type PlanIntent } from "@/lib/plan-intent";

/** Builds /login or /register links that keep ?plan=&category= and ?next=. */
export function authHref(path: string, opts: { planIntent?: PlanIntent; next?: string | null }): string {
  let href = withPlanIntent(path, opts.planIntent ?? {});
  if (opts.next) href += `${href.includes("?") ? "&" : "?"}next=${encodeURIComponent(opts.next)}`;
  return href;
}
