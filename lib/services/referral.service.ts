import "server-only";
/* eslint-disable @typescript-eslint/no-unused-vars -- keeps the call signature the action already uses */
import type { ReferralSummary } from "@/lib/types/referral.types";
import { strapi } from "./strapi";

/**
 * Referrals: GET /api/referrals/me returns the student's own code and the people who applied
 * with it (first name + initial only). The code is made by Strapi and can't be changed.
 */
export async function fetchReferralSummary(token: string, _userId: number, _username: string): Promise<ReferralSummary> {
  const json = await strapi<{ data: ReferralSummary }>(token, "/referrals/me");
  return json.data;
}
