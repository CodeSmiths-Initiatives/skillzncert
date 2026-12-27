/**
 * semester-record controller: one record per student (current semester + every move).
 * Students read only their own, without who moved them. Staff save many at once with
 * POST /semester-records/bulk { records: [...] } in one transaction (promotions, undo, set).
 */

import { factories } from '@strapi/strapi';
import { getCaller, hasFullAccess } from '../../../utils/access';

const UID = 'api::semester-record.semester-record';
const STAFF_ONLY = 'Only Skillz\'n\'Cert staff can change semesters.';
const MAX = 2000;
const KINDS = ['start', 'promote', 'set'];

function problem(r: any): string | null {
  if (!r || typeof r !== 'object' || !Number.isInteger(Number(r.userId))) return 'Each record needs a student.';
  if (!Number.isInteger(r.semester) || r.semester < 1 || r.semester > 4) return 'A semester must be between 1 and 4.';
  if (!['active', 'completed'].includes(r.status)) return 'A record has an unknown status.';
  if (!r.since || !r.enrolledAt) return 'A record is missing its dates.';
  if (!Array.isArray(r.history) || r.history.some((h: any) => !h || !KINDS.includes(h.kind))) return 'A record has an unknown move.';
  return null;
}

const clean = (r: any) => ({
  semester: r.semester,
  status: r.status,
  since: r.since,
  session: r.session || null,
  completedAt: r.completedAt || null,
  enrolledAt: r.enrolledAt,
  history: r.history.map((h: any) => ({
    from: h.from, to: h.to, kind: h.kind, date: h.date, by: String(h.by ?? '').slice(0, 120), note: String(h.note ?? '').slice(0, 120), notified: Boolean(h.notified),
  })),
});

export default factories.createCoreController(UID, ({ strapi }) => ({
  async find(ctx: any) {
    if (hasFullAccess(ctx)) {
      ctx.query = { ...ctx.query, populate: { user: { fields: ['id'] } } };
      return super.find(ctx);
    }
    if (getCaller(ctx) === 'guest') return ctx.unauthorized('Please log in to continue.');
    const own = await strapi.documents(UID).findMany({
      filters: { user: { id: ctx.state.user.id } },
      populate: { user: { fields: ['id'] } },
    } as any);
    const hidden = own.map((r: any) => ({ ...r, history: (r.history ?? []).map((h: any) => ({ ...h, by: '' })) }));
    return this.transformResponse(await this.sanitizeOutput(hidden, ctx));
  },

  async findOne(ctx: any) {
    return hasFullAccess(ctx) ? super.findOne(ctx) : ctx.notFound('Record not found.');
  },

  async bulk(ctx: any) {
    if (!hasFullAccess(ctx)) return ctx.forbidden(STAFF_ONLY);
    const records = ctx.request.body?.data?.records;
    if (!Array.isArray(records) || !records.length) return ctx.badRequest('Choose at least one student.');
    if (records.length > MAX) return ctx.badRequest(`Save at most ${MAX} students at a time.`);
    for (const r of records) {
      const issue = problem(r);
      if (issue) return ctx.badRequest(issue);
    }
    const ids = [...new Set(records.map((r: any) => Number(r.userId)))];
    const found = await strapi.db.query('plugin::users-permissions.user').count({ where: { id: { $in: ids } } });
    if (found !== ids.length) return ctx.badRequest("Some of these students don't have an account. Refresh and try again.");

    await strapi.db.transaction(async () => {
      for (const r of records) {
        const userId = Number(r.userId);
        const existing = await strapi.db.query(UID).findMany({ select: ['documentId'], where: { user: { id: userId } } });
        const [keep, ...extra] = existing;
        for (const e of extra) await strapi.documents(UID).delete({ documentId: e.documentId } as any);
        if (keep) await strapi.documents(UID).update({ documentId: keep.documentId, data: clean(r) } as any);
        else await strapi.documents(UID).create({ data: { ...clean(r), user: userId } } as any);
      }
    });
    ctx.body = { data: { saved: records.length } };
  },

  async create(ctx: any) {
    return ctx.forbidden('Use the Semesters page to change semesters.');
  },

  async update(ctx: any) {
    return ctx.forbidden('Use the Semesters page to change semesters.');
  },

  async delete(ctx: any) {
    return hasFullAccess(ctx) ? super.delete(ctx) : ctx.forbidden(STAFF_ONLY);
  },
}));
