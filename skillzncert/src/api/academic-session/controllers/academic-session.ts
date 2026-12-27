/**
 * academic-session controller: everyone logged in reads the sessions; staff save them with
 * POST /academic-sessions/save { key, semesters, makeCurrent } and pick the current one with
 * POST /academic-sessions/current { key }. Exactly one session is current.
 */

import { factories } from '@strapi/strapi';
import { getCaller, hasFullAccess } from '../../../utils/access';

const UID = 'api::academic-session.academic-session';
const STAFF_ONLY = 'Only Skillz\'n\'Cert staff can change academic sessions.';
const KEY = /^(\d{4})\/(\d{4})$/;
const YMD = /^\d{4}-\d{2}-\d{2}$/;

function sessionProblem(key: unknown, semesters: any): string | null {
  const m = typeof key === 'string' ? KEY.exec(key) : null;
  if (!m || Number(m[2]) !== Number(m[1]) + 1) return 'Name the session like 2026/2027 (two consecutive years).';
  if (!Array.isArray(semesters) || semesters.length !== 4) return 'Enter dates for all four semesters.';
  for (let i = 0; i < 4; i += 1) {
    const s = semesters[i];
    if (!s || !YMD.test(s.start) || !YMD.test(s.end)) return `Enter a start and end date for Semester ${i + 1}.`;
    if (s.end <= s.start) return `Semester ${i + 1} must end after it starts.`;
    if (i > 0 && s.start <= semesters[i - 1].end) return `Semester ${i + 1} must start after Semester ${i} ends.`;
  }
  return null;
}

export default factories.createCoreController(UID, ({ strapi }) => {
  async function setOnlyCurrent(documentId: string) {
    await strapi.db.query(UID).updateMany({ where: { documentId: { $ne: documentId } }, data: { isCurrent: false } });
    await strapi.db.query(UID).updateMany({ where: { documentId }, data: { isCurrent: true } });
  }

  async function list(controller: any, ctx: any) {
    const rows = await strapi.documents(UID).findMany({ sort: ['key:asc'] } as any);
    return controller.transformResponse(await controller.sanitizeOutput(rows, ctx));
  }

  return {
    async find(ctx: any) {
      if (getCaller(ctx) === 'guest') return ctx.unauthorized('Please log in to continue.');
      return super.find(ctx);
    },

    async findOne(ctx: any) {
      if (getCaller(ctx) === 'guest') return ctx.unauthorized('Please log in to continue.');
      return super.findOne(ctx);
    },

    async save(ctx: any) {
      if (!hasFullAccess(ctx)) return ctx.forbidden(STAFF_ONLY);
      const { key, semesters, makeCurrent } = ctx.request.body?.data ?? {};
      const issue = sessionProblem(key, semesters);
      if (issue) return ctx.badRequest(issue);
      const dates = semesters.map((s: any) => ({ start: s.start, end: s.end }));

      await strapi.db.transaction(async () => {
        const existing = await strapi.db.query(UID).findOne({ select: ['documentId'], where: { key } });
        const doc = existing
          ? await strapi.documents(UID).update({ documentId: existing.documentId, data: { semesters: dates } } as any)
          : await strapi.documents(UID).create({ data: { key, semesters: dates, isCurrent: false } } as any);
        const anyCurrent = await strapi.db.query(UID).findOne({ select: ['id'], where: { isCurrent: true } });
        if (makeCurrent === true || !anyCurrent) await setOnlyCurrent(doc.documentId);
      });
      return list(this, ctx);
    },

    async makeCurrent(ctx: any) {
      if (!hasFullAccess(ctx)) return ctx.forbidden(STAFF_ONLY);
      const key = ctx.request.body?.data?.key;
      const session = await strapi.db.query(UID).findOne({ select: ['documentId'], where: { key } });
      if (!session) return ctx.notFound('That session no longer exists.');
      await setOnlyCurrent(session.documentId);
      return list(this, ctx);
    },

    async create(ctx: any) {
      return ctx.forbidden('Use the Academic settings page to add sessions.');
    },

    async update(ctx: any) {
      return ctx.forbidden('Use the Academic settings page to edit sessions.');
    },

    async delete(ctx: any) {
      if (!hasFullAccess(ctx)) return ctx.forbidden(STAFF_ONLY);
      const session = await strapi.db.query(UID).findOne({ where: { documentId: ctx.params.id } });
      if (!session) return ctx.notFound('That session no longer exists.');
      if (session.isCurrent) return ctx.badRequest("You can't delete the current session. Make another one current first.");
      if ((await strapi.db.query(UID).count({})) <= 1) return ctx.badRequest('Keep at least one session.');
      return super.delete(ctx);
    },
  };
});
