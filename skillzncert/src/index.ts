import type { Core } from '@strapi/strapi';
import { ensureFirstSession, grantFeaturePermissions } from './utils/feature-permissions';

export default {
  register(/* { strapi }: { strapi: Core.Strapi } */) {},

  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    await grantFeaturePermissions(strapi);
    await ensureFirstSession(strapi);
  },
};
