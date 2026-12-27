/**
 * announcement controller: every logged-in user can read, only staff can post, edit or delete.
 */

import { factories } from '@strapi/strapi';
import { getCaller, hasFullAccess } from '../../../utils/access';

const UID = 'api::announcement.announcement';
const STAFF_ONLY = 'Only Skillz\'n\'Cert staff can manage announcements.';

export default factories.createCoreController(UID, ({ strapi }) => ({
  async find(ctx: any) {
    if (getCaller(ctx) === 'guest') return ctx.unauthorized('Please log in to continue.');
    return super.find(ctx);
  },

  async findOne(ctx: any) {
    if (getCaller(ctx) === 'guest') return ctx.unauthorized('Please log in to continue.');
    return super.findOne(ctx);
  },

  async create(ctx: any) {
    return hasFullAccess(ctx) ? super.create(ctx) : ctx.forbidden(STAFF_ONLY);
  },

  async update(ctx: any) {
    return hasFullAccess(ctx) ? super.update(ctx) : ctx.forbidden(STAFF_ONLY);
  },

  async delete(ctx: any) {
    if (!hasFullAccess(ctx)) return ctx.forbidden(STAFF_ONLY);
    const announcement = await strapi.db.query(UID).findOne({ select: ['id'], where: { documentId: ctx.params.id } });
    if (!announcement) return ctx.notFound('That announcement no longer exists.');

    // Find its read marks first: deleting the announcement unlinks them
    const reads = await strapi.db.query('api::announcement-read.announcement-read').findMany({
      select: ['id'],
      where: { announcement: { id: announcement.id } },
    });
    const response = await super.delete(ctx);
    if (reads.length) {
      await strapi.db.query('api::announcement-read.announcement-read').deleteMany({
        where: { id: { $in: reads.map((r: any) => r.id) } },
      });
    }
    return response;
  },
}));
