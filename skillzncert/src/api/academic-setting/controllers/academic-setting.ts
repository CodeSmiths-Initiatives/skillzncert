/**
 * academic-setting controller: everyone logged in reads the settings (students need
 * showToStudents); only staff change them.
 */

import { factories } from '@strapi/strapi';
import { getCaller, hasFullAccess } from '../../../utils/access';

export default factories.createCoreController('api::academic-setting.academic-setting', () => ({
  async find(ctx: any) {
    if (getCaller(ctx) === 'guest') return ctx.unauthorized('Please log in to continue.');
    return super.find(ctx);
  },

  async update(ctx: any) {
    if (!hasFullAccess(ctx)) return ctx.forbidden('Only Skillz\'n\'Cert staff can change academic settings.');
    const s = ctx.request.body?.data ?? {};
    if (![3, 4, 6].includes(s.lengthMonths)) return ctx.badRequest('Choose a semester length of 3, 4 or 6 months.');
    if (!Number.isInteger(s.graceDays) || s.graceDays < 0 || s.graceDays > 60) return ctx.badRequest('Grace days must be between 0 and 60.');
    ctx.request.body = {
      data: {
        lengthMonths: s.lengthMonths,
        graceDays: s.graceDays,
        holdUntilPaid: s.holdUntilPaid === true,
        requireNote: s.requireNote === true,
        showToStudents: s.showToStudents === true,
        notify: s.notify === true,
      },
    };
    return super.update(ctx);
  },

  async delete(ctx: any) {
    return hasFullAccess(ctx) ? super.delete(ctx) : ctx.forbidden("Academic settings can't be deleted.");
  },
}));
