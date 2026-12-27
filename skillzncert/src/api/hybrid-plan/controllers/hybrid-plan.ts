/**
 * hybrid-plan controller: every logged-in user reads the plan; only staff change it.
 * The plan: { morning|noon|evening: { Mon..Sat: "online" | "physical" } }
 */

import { factories } from '@strapi/strapi';
import { getCaller, hasFullAccess } from '../../../utils/access';

const BATCHES = ['morning', 'noon', 'evening'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function validPlan(plan: any): boolean {
  return (
    plan && typeof plan === 'object' && !Array.isArray(plan) &&
    Object.keys(plan).every((b) => BATCHES.includes(b)) &&
    BATCHES.every((b) => {
      const days = plan[b];
      return days && typeof days === 'object' && !Array.isArray(days) &&
        Object.entries(days).every(([d, m]) => DAYS.includes(d) && (m === 'online' || m === 'physical'));
    })
  );
}

export default factories.createCoreController('api::hybrid-plan.hybrid-plan', () => ({
  async find(ctx: any) {
    if (getCaller(ctx) === 'guest') return ctx.unauthorized('Please log in to continue.');
    return super.find(ctx);
  },

  async update(ctx: any) {
    if (!hasFullAccess(ctx)) return ctx.forbidden('Only Skillz\'n\'Cert staff can change the day plan.');
    const plan = ctx.request.body?.data?.plan;
    if (!validPlan(plan)) return ctx.badRequest("That day plan isn't valid. Please try again.");
    ctx.request.body = { data: { plan } };
    return super.update(ctx);
  },

  async delete(ctx: any) {
    return hasFullAccess(ctx) ? super.delete(ctx) : ctx.forbidden("The day plan can't be deleted.");
  },
}));
