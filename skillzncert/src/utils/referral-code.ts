/**
 * Each student's own referral code (enrollment.myReferralCode), e.g. SNC-ADEO4821.
 * Made once, never changed, unique. Students can't set it themselves.
 */

import { randomInt } from 'crypto';

const ENROLLMENT = 'api::enrollment.enrollment';

export async function referralCodeFor(strapi: any, enrollment: { id: number; documentId: string; firstName?: string | null }) {
  const letters = (enrollment.firstName ?? '').replace(/[^a-z]/gi, '').slice(0, 4).toUpperCase().padEnd(4, 'X');
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = `SNC-${letters}${randomInt(1000, 10000)}`;
    const taken = await strapi.db.query(ENROLLMENT).findOne({ select: ['id'], where: { myReferralCode: { $eqi: code } } });
    if (taken) continue;
    try {
      await strapi.db.query(ENROLLMENT).update({ where: { id: enrollment.id }, data: { myReferralCode: code } });
      return code;
    } catch {
      // Lost a race for the same code: try another
    }
  }
  throw new Error('Could not create a referral code');
}
