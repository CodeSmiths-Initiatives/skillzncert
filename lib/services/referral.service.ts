import "server-only";
/* eslint-disable @typescript-eslint/no-unused-vars -- mock services keep the real call signature (token) */
import type { ReferralSummary } from "@/lib/types/referral.types";
import { daysAgo, userStore } from "./mock-store";

/**
 * MOCK — referrals. Future Strapi: a `referralCode` per student and
 * GET /api/enrollments?filters[referralCode]=<code> (masked names). See BACKEND_TODO.md.
 */
export async function fetchReferralSummary(_token: string, userId: number, username: string): Promise<ReferralSummary> {
  return userStore("referrals", userId, () => ({
    code: `SNC-${username.replace(/[^a-z0-9]/gi, "").slice(0, 4).toUpperCase() || "STUD"}${String(userId).padStart(3, "0")}`,
    referrals: [
      { id: "ref_1", name: "Ade O.", joinedAt: daysAgo(12), status: "paid" as const },
      { id: "ref_2", name: "Chioma N.", joinedAt: daysAgo(4), status: "applied" as const },
    ],
  }));
}
