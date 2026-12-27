/**
 * revenue-partner controller: staff only. Partners are entered in the Strapi admin panel
 * (Content Manager) once finance confirms them; the website checks they add up to 100%.
 */

import { factories } from '@strapi/strapi';
import { hasFullAccess } from '../../../utils/access';

const STAFF_ONLY = 'Only Skillz\'n\'Cert staff can see revenue partners.';

export default factories.createCoreController('api::revenue-partner.revenue-partner', () => ({
  async find(ctx: any) {
    return hasFullAccess(ctx) ? super.find(ctx) : ctx.forbidden(STAFF_ONLY);
  },
  async findOne(ctx: any) {
    return hasFullAccess(ctx) ? super.findOne(ctx) : ctx.forbidden(STAFF_ONLY);
  },
  async create(ctx: any) {
    return hasFullAccess(ctx) ? super.create(ctx) : ctx.forbidden(STAFF_ONLY);
  },
  async update(ctx: any) {
    return hasFullAccess(ctx) ? super.update(ctx) : ctx.forbidden(STAFF_ONLY);
  },
  async delete(ctx: any) {
    return hasFullAccess(ctx) ? super.delete(ctx) : ctx.forbidden(STAFF_ONLY);
  },
}));
