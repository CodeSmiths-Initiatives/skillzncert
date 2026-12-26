/**
 * audit-log controller: students can add entries under their own name and read only their own.
 */

import { factories } from '@strapi/strapi';
import { findOwn, getCaller, hasFullAccess, ownsRecord } from '../../../utils/access';

const UID = 'api::audit-log.audit-log';

export default factories.createCoreController(UID, () => ({
  async find(ctx: any) {
    if (hasFullAccess(ctx)) return super.find(ctx);
    if (getCaller(ctx) === 'guest') return ctx.unauthorized('Please log in to continue.');
    return findOwn(this, UID, ctx, { userId: ctx.state.user.id });
  },

  async findOne(ctx: any) {
    if (hasFullAccess(ctx)) return super.findOne(ctx);
    if (getCaller(ctx) === 'guest') return ctx.unauthorized('Please log in to continue.');
    if (!(await ownsRecord(UID, ctx.params.id, { userId: ctx.state.user.id }))) {
      return ctx.notFound('Record not found.');
    }
    return super.findOne(ctx);
  },

  async create(ctx: any) {
    if (hasFullAccess(ctx)) return super.create(ctx);
    const user = ctx.state.user;
    if (!user) return ctx.unauthorized('Please log in to continue.');
    const data = ctx.request.body?.data;
    if (!data || typeof data !== 'object') return ctx.badRequest('The activity details are missing.');
    Object.assign(data, { userId: user.id, userName: user.username, userEmail: user.email });
    return super.create(ctx);
  },

  async update(ctx: any) {
    return hasFullAccess(ctx) ? super.update(ctx) : ctx.forbidden("Activity records can't be changed.");
  },

  async delete(ctx: any) {
    return hasFullAccess(ctx) ? super.delete(ctx) : ctx.forbidden("Activity records can't be deleted.");
  },
}));
