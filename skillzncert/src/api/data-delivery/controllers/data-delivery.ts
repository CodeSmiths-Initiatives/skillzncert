/**
 * data-delivery controller: staff record each month's bundle (one record per student and month,
 * saving again updates it). Students read only their own.
 */

import { factories } from '@strapi/strapi';
import { findOwn, getCaller, hasFullAccess } from '../../../utils/access';

const UID = 'api::data-delivery.data-delivery';
const STAFF_ONLY = 'Only Skillz\'n\'Cert staff can record data deliveries.';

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

  /** { user, month, network, number, status, method?, transactionId? } */
  async create(ctx: any) {
    if (!hasFullAccess(ctx)) return ctx.forbidden(STAFF_ONLY);
    const data = ctx.request.body?.data ?? {};
    const userId = Number(data.user);
    const month = Number(data.month);
    if (!Number.isInteger(userId) || !Number.isInteger(month) || month < 1 || month > 12) {
      return ctx.badRequest('Choose a student and a month from 1 to 12.');
    }
    if (!['delivered', 'failed'].includes(data.status)) return ctx.badRequest('Choose delivered or failed.');
    if (data.status === 'delivered' && !String(data.transactionId ?? '').trim()) {
      return ctx.badRequest('Add the transaction ID from the transfer.');
    }
    const student = await strapi.db.query('plugin::users-permissions.user').findOne({ select: ['id'], where: { id: userId } });
    if (!student) return ctx.notFound('Student not found.');

    const values = {
      network: data.network,
      number: data.number,
      bundle: data.bundle || '5GB',
      status: data.status,
      method: data.method || null,
      transactionId: data.status === 'delivered' ? String(data.transactionId).trim() : data.transactionId || null,
      deliveredAt: data.status === 'delivered' ? new Date().toISOString() : null,
      ...(ctx.state.user ? { recordedBy: ctx.state.user.id } : {}),
    };

    const existing = await strapi.db.query(UID).findOne({ select: ['documentId'], where: { user: { id: userId }, month } });
    const saved = existing
      ? await strapi.documents(UID).update({ documentId: existing.documentId, data: values } as any)
      : await strapi.documents(UID).create({ data: { ...values, user: userId, month } } as any);
    const full = await strapi.documents(UID).findOne({ documentId: saved.documentId, populate: { user: { fields: ['id'] } } } as any);
    if (!existing) ctx.status = 201;
    return this.transformResponse(await this.sanitizeOutput(full, ctx));
  },

  async update(ctx: any) {
    return hasFullAccess(ctx) ? super.update(ctx) : ctx.forbidden(STAFF_ONLY);
  },

  async delete(ctx: any) {
    return hasFullAccess(ctx) ? super.delete(ctx) : ctx.forbidden(STAFF_ONLY);
  },
}));
