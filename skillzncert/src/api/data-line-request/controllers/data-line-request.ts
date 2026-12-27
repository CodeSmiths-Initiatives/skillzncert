/**
 * data-line-request controller: a student asks for their free data on another line (one pending
 * request at a time) and sees only their own; staff approve or decline.
 */

import { factories } from '@strapi/strapi';
import { findOwn, getCaller, hasFullAccess } from '../../../utils/access';

const UID = 'api::data-line-request.data-line-request';
const NETWORKS = ['Mtn', 'Glo', 'Airtel', 'mobile9'];
const NUMBER = /^[1-9]\d{9}$/;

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

  /** A student: { network, number } */
  async create(ctx: any) {
    const user = ctx.state.user;
    if (!user) return ctx.forbidden('Only students can ask to change their data line.');
    const { network, number } = ctx.request.body?.data ?? {};
    if (!NETWORKS.includes(network)) return ctx.badRequest('Choose a network.');
    if (typeof number !== 'string' || !NUMBER.test(number)) return ctx.badRequest('Enter a valid phone number, like 0803 123 4567.');

    const pending = await strapi.db.query(UID).findOne({ select: ['id'], where: { user: { id: user.id }, status: 'pending' } });
    if (pending) return ctx.badRequest('You already have a change waiting for approval.');

    ctx.request.body = { data: { user: user.id, network, number, status: 'pending' } };
    return super.create(ctx);
  },

  /** Staff: { status: approved | declined } */
  async update(ctx: any) {
    if (!hasFullAccess(ctx)) return ctx.forbidden('Only Skillz\'n\'Cert staff can approve line changes.');
    const status = ctx.request.body?.data?.status;
    if (!['approved', 'declined'].includes(status)) return ctx.badRequest('Choose approve or decline.');
    const request = await strapi.db.query(UID).findOne({ select: ['id', 'status'], where: { documentId: ctx.params.id } });
    if (!request) return ctx.notFound('Request not found.');
    if (request.status !== 'pending') return ctx.badRequest('This request has already been decided.');
    ctx.request.body = { data: { status, decidedAt: new Date().toISOString() } };
    return super.update(ctx);
  },

  async delete(ctx: any) {
    return hasFullAccess(ctx) ? super.delete(ctx) : ctx.forbidden("Requests can't be deleted.");
  },
}));
