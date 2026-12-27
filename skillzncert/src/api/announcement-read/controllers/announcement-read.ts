/**
 * announcement-read controller: a student marks announcements read for themselves and sees only
 * their own read marks. Marking twice is fine.
 */

import { factories } from '@strapi/strapi';
import { findOwn, getCaller, hasFullAccess } from '../../../utils/access';

const UID = 'api::announcement-read.announcement-read';

export default factories.createCoreController(UID, ({ strapi }) => ({
  async find(ctx: any) {
    if (hasFullAccess(ctx)) return super.find(ctx);
    if (getCaller(ctx) === 'guest') return ctx.unauthorized('Please log in to continue.');
    return findOwn(this, UID, ctx, { user: { id: ctx.state.user.id } });
  },

  async findOne(ctx: any) {
    return hasFullAccess(ctx) ? super.findOne(ctx) : ctx.notFound('Record not found.');
  },

  async create(ctx: any) {
    const user = ctx.state.user;
    if (!user) return ctx.unauthorized('Please log in to continue.');
    const announcementId = ctx.request.body?.data?.announcement;
    if (typeof announcementId !== 'string' || !announcementId) {
      return ctx.badRequest('Choose an announcement to mark as read.');
    }

    const announcement = await strapi.db
      .query('api::announcement.announcement')
      .findOne({ select: ['id'], where: { documentId: announcementId } });
    if (!announcement) return ctx.notFound('That announcement no longer exists.');

    const existing = await strapi.db.query(UID).findOne({
      where: { announcement: { id: announcement.id }, user: { id: user.id } },
    });
    if (existing) return this.transformResponse(await this.sanitizeOutput(existing, ctx));

    ctx.request.body = { data: { announcement: announcementId, user: user.id } };
    return super.create(ctx);
  },

  async update(ctx: any) {
    return hasFullAccess(ctx) ? super.update(ctx) : ctx.forbidden("Read marks can't be changed.");
  },

  async delete(ctx: any) {
    return hasFullAccess(ctx) ? super.delete(ctx) : ctx.forbidden("Read marks can't be deleted.");
  },
}));
