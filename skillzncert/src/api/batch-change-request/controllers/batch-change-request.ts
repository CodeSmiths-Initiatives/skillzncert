/**
 * batch-change-request controller: a student asks to move class time (one pending request at a
 * time) and sees only their own. Staff approve or decline; approving moves the student's
 * enrollment to the new time (enrollment.timeBatch).
 */

import { factories } from '@strapi/strapi';
import { findOwn, getCaller, hasFullAccess } from '../../../utils/access';

const UID = 'api::batch-change-request.batch-change-request';
const BATCHES = ['morning', 'noon', 'evening'];

export default factories.createCoreController(UID, ({ strapi }) => ({
  async find(ctx: any) {
    ctx.query = { ...ctx.query, populate: { user: { fields: ['id'] } } };
    if (hasFullAccess(ctx)) return super.find(ctx);
    if (getCaller(ctx) === 'guest') return ctx.unauthorized('Please log in to continue.');
    return findOwn(this, UID, ctx, { user: { id: ctx.state.user.id } });
  },

  async findOne(ctx: any) {
    return hasFullAccess(ctx) ? super.findOne(ctx) : ctx.notFound('Record not found.');
  },

  /** A student: { toTimeBatch, reason } */
  async create(ctx: any) {
    const user = ctx.state.user;
    if (!user) return ctx.forbidden('Only students can ask to change their class time.');
    const data = ctx.request.body?.data ?? {};
    const reason = typeof data.reason === 'string' ? data.reason.trim() : '';
    if (!BATCHES.includes(data.toTimeBatch)) return ctx.badRequest('Choose the class time you want to move to.');
    if (reason.length < 10 || reason.length > 500) return ctx.badRequest('Tell us why in 10–500 characters.');

    const enrollment = await strapi.db.query('api::enrollment.enrollment').findOne({
      select: ['id', 'timeBatch', 'isPaymentDone'],
      where: { user: { id: user.id } },
    });
    if (!enrollment) return ctx.badRequest('Please complete your application first.');
    if (enrollment.timeBatch && enrollment.timeBatch === data.toTimeBatch) {
      return ctx.badRequest("You're already in that class time.");
    }
    const pending = await strapi.db.query(UID).findOne({ select: ['id'], where: { user: { id: user.id }, status: 'pending' } });
    if (pending) return ctx.badRequest('You already have a change waiting for approval.');

    const from = BATCHES.includes(data.fromTimeBatch) ? data.fromTimeBatch : enrollment.timeBatch ?? null;
    ctx.request.body = {
      data: { user: user.id, fromTimeBatch: from, toTimeBatch: data.toTimeBatch, reason, status: 'pending', studentName: user.username },
    };
    return super.create(ctx);
  },

  /** Staff: { status: approved | declined } */
  async update(ctx: any) {
    if (!hasFullAccess(ctx)) return ctx.forbidden('Only Skillz\'n\'Cert staff can approve class time changes.');
    const status = ctx.request.body?.data?.status;
    if (!['approved', 'declined'].includes(status)) return ctx.badRequest('Choose approve or decline.');
    const request = await strapi.db.query(UID).findOne({ where: { documentId: ctx.params.id }, populate: ['user'] });
    if (!request) return ctx.notFound('Request not found.');
    if (request.status !== 'pending') return ctx.badRequest('This request has already been decided.');

    if (status === 'approved') {
      const enrollment = await strapi.db.query('api::enrollment.enrollment').findOne({
        select: ['documentId'],
        where: { user: { id: request.user?.id } },
      });
      if (!enrollment) return ctx.badRequest("This student doesn't have an application to move.");
      await strapi.documents('api::enrollment.enrollment').update({
        documentId: enrollment.documentId,
        data: { timeBatch: request.toTimeBatch },
      } as any);
    }
    ctx.request.body = { data: { status, decidedAt: new Date().toISOString() } };
    return super.update(ctx);
  },

  async delete(ctx: any) {
    return hasFullAccess(ctx) ? super.delete(ctx) : ctx.forbidden("Requests can't be deleted.");
  },
}));
