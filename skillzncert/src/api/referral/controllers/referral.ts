/**
 * GET /api/referrals/me: the signed-in student's own referral code, and the people who applied
 * with it. Names are shortened to first name + initial; nothing else about them is shared.
 */

import { referralCodeFor } from '../../../utils/referral-code';

const ENROLLMENT = 'api::enrollment.enrollment';

const mask = (first?: string | null, last?: string | null) =>
  [first?.trim(), last?.trim() ? `${last.trim()[0].toUpperCase()}.` : ''].filter(Boolean).join(' ') || 'A student';

export default {
  async me(ctx: any) {
    const user = ctx.state.user;
    if (!user) return ctx.unauthorized('Please log in to continue.');

    const own = await strapi.db.query(ENROLLMENT).findOne({ where: { user: { id: user.id } } });
    if (!own) return ctx.badRequest('Complete your application to get your referral code.');
    const code = own.myReferralCode || (await referralCodeFor(strapi, own));

    const referred = await strapi.db.query(ENROLLMENT).findMany({
      select: ['id', 'firstName', 'lastName', 'createdAt', 'isPaymentDone'],
      where: { referralCode: { $eqi: code }, id: { $ne: own.id } },
      orderBy: { createdAt: 'desc' },
    });

    ctx.body = {
      data: {
        code,
        referrals: referred.map((e: any, i: number) => ({
          id: `ref_${i + 1}`,
          name: mask(e.firstName, e.lastName),
          joinedAt: e.createdAt,
          status: e.isPaymentDone ? 'paid' : 'applied',
        })),
      },
    };
  },
};
