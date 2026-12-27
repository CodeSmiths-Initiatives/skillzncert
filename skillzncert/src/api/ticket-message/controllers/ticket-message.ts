/**
 * ticket-message controller: messages are read and written through support tickets
 * (/support-tickets and /support-tickets/:id/reply). Only staff can use these routes directly.
 */

import { factories } from '@strapi/strapi';
import { hasFullAccess } from '../../../utils/access';

const NO = (ctx: any) => ctx.forbidden('Use the support ticket to read or reply.');

export default factories.createCoreController('api::ticket-message.ticket-message', () => ({
  async find(ctx: any) {
    return hasFullAccess(ctx) ? super.find(ctx) : NO(ctx);
  },
  async findOne(ctx: any) {
    return hasFullAccess(ctx) ? super.findOne(ctx) : NO(ctx);
  },
  async create(ctx: any) {
    return hasFullAccess(ctx) ? super.create(ctx) : NO(ctx);
  },
  async update(ctx: any) {
    return hasFullAccess(ctx) ? super.update(ctx) : NO(ctx);
  },
  async delete(ctx: any) {
    return hasFullAccess(ctx) ? super.delete(ctx) : NO(ctx);
  },
}));
