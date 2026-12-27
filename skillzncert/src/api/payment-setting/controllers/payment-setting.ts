/**
 * payment-setting controller: the draft prices editor. Staff only, students can't read it.
 * Checkout still charges the prices in the website code (lib/payment-plans.ts).
 */

import { factories } from '@strapi/strapi';
import { hasFullAccess } from '../../../utils/access';

const STAFF_ONLY = 'Only Skillz\'n\'Cert staff can see payment settings.';

export default factories.createCoreController('api::payment-setting.payment-setting', () => ({
  async find(ctx: any) {
    return hasFullAccess(ctx) ? super.find(ctx) : ctx.forbidden(STAFF_ONLY);
  },

  async update(ctx: any) {
    if (!hasFullAccess(ctx)) return ctx.forbidden(STAFF_ONLY);
    const { feeKobo, plans } = ctx.request.body?.data ?? {};
    const int = (n: unknown, min = 0) => Number.isInteger(n) && (n as number) >= min;
    if (!int(feeKobo) || !Array.isArray(plans) || !plans.length) return ctx.badRequest('Check the fee and plan amounts.');
    for (const p of plans) {
      if (!p || typeof p.name !== 'string' || !int(p.amountKobo, 1) || !int(p.firstKobo, 1) || !int(p.subsequentKobo) || !int(p.instalments, 1) || !int(p.intervalMonths)) {
        return ctx.badRequest(`Check the amounts for ${p?.name ?? 'a plan'}.`);
      }
      if (p.firstKobo + p.subsequentKobo * (p.instalments - 1) !== p.amountKobo) {
        return ctx.badRequest(`${p.name}: the instalments don't add up to the plan total.`);
      }
    }
    ctx.request.body = { data: { feeKobo, plans, savedAt: new Date().toISOString() } };
    return super.update(ctx);
  },

  async delete(ctx: any) {
    return hasFullAccess(ctx) ? super.delete(ctx) : ctx.forbidden(STAFF_ONLY);
  },
}));
