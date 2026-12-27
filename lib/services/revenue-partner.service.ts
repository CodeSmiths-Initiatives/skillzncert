import "server-only";
import { REVENUE_SHARE } from "@/lib/config/revenue-share";
import { strapiAll } from "./strapi";

/**
 * Revenue partners: entered by staff in the Strapi admin panel (Revenue Partner) once finance
 * confirms them. Until any active partner exists, the list in lib/config/revenue-share.ts is used.
 */
export type RevenuePartner = { id: string; name: string; percent: number };
type Row = { documentId: string; name: string; percent: number | string; active?: boolean | null; effectiveFrom?: string | null };

export async function fetchRevenuePartners(
  token: string
): Promise<{ partners: RevenuePartner[]; fromStrapi: boolean; problem: string | null }> {
  const rows = (await strapiAll<Row>(token, "/revenue-partners", { sort: "percent:desc" })).filter((r) => r.active !== false);
  if (!rows.length) {
    return { partners: REVENUE_SHARE.partners.map((p) => ({ ...p })), fromStrapi: false, problem: null };
  }
  const partners = rows.map((r) => ({ id: r.documentId, name: r.name, percent: Number(r.percent) }));
  const total = Math.round(partners.reduce((sum, p) => sum + p.percent, 0) * 100) / 100;
  const problem = total === 100 ? null : `The active revenue partners add up to ${total}%, not 100%. Fix them in Strapi (Revenue Partner).`;
  return { partners, fromStrapi: true, problem };
}
