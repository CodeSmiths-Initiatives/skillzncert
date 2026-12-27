/**
 * individual-schedule controller: one personal timetable per student.
 * Students read only their own (without who set it). Staff save for many students at once with
 * POST /individual-schedules/bulk { schedules: [...] }, in one transaction, so a batch is never
 * half-updated. Saving for a student who already has one replaces it.
 */

import { factories } from '@strapi/strapi';
import { findOwn, getCaller, hasFullAccess } from '../../../utils/access';

const UID = 'api::individual-schedule.individual-schedule';
const STAFF_ONLY = 'Only Skillz\'n\'Cert staff can set personal schedules.';
const WEEK = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const MAX = 300;

function problem(s: any): string | null {
  if (!s || typeof s !== 'object') return 'A schedule is missing.';
  if (!Number.isInteger(Number(s.userId))) return 'Each schedule needs a student.';
  const days = s.days;
  if (!Array.isArray(days) || days.length !== 7 || WEEK.some((d, i) => days[i]?.day !== d)) {
    return 'Set the class days again and try once more.';
  }
  const on = days.filter((d: any) => !d.off);
  if (!on.length) return 'Turn on at least one class day.';
  for (const d of on) {
    if (!HHMM.test(d.start) || !HHMM.test(d.end) || d.end <= d.start) return 'Each class day needs an end time after its start time.';
    if (!['online', 'in-person'].includes(d.mode)) return 'Choose online or in person for each class day.';
  }
  if ((s.from && !YMD.test(s.from)) || (s.until && !YMD.test(s.until))) return 'Check the dates.';
  if (s.from && s.until && s.until < s.from) return 'The end date must be on or after the start date.';
  if (typeof s.reason === 'string' && s.reason.length > 80) return 'Keep the reason to 80 characters.';
  return null;
}

const clean = (s: any) => ({
  enrollmentDocumentId: s.enrollmentDocumentId ?? null,
  studentName: s.studentName ?? null,
  email: s.email ?? null,
  batchName: s.batchName ?? null,
  days: s.days.map((d: any) => ({ day: d.day, off: Boolean(d.off), start: d.start, end: d.end, mode: d.mode })),
  from: s.from || null,
  until: s.until || null,
  reason: s.reason ?? '',
  baseTimetable: ['morning', 'noon', 'evening'].includes(s.baseTimetable) ? s.baseTimetable : null,
  groupLabel: s.groupLabel ?? null,
  setBy: s.updatedBy ?? null,
});

export default factories.createCoreController(UID, ({ strapi }) => ({
  async find(ctx: any) {
    ctx.query = { ...ctx.query, populate: { user: { fields: ['id'] } } };
    if (hasFullAccess(ctx)) return super.find(ctx);
    if (getCaller(ctx) === 'guest') return ctx.unauthorized('Please log in to continue.');
    ctx.query = { ...ctx.query, fields: [...Object.keys(clean({ days: [] })).filter((f) => f !== 'setBy'), 'updatedAt'] };
    return findOwn(this, UID, ctx, { user: { id: ctx.state.user.id } });
  },

  async findOne(ctx: any) {
    return hasFullAccess(ctx) ? super.findOne(ctx) : ctx.notFound('Record not found.');
  },

  async bulk(ctx: any) {
    if (!hasFullAccess(ctx)) return ctx.forbidden(STAFF_ONLY);
    const schedules = ctx.request.body?.data?.schedules;
    if (!Array.isArray(schedules) || !schedules.length) return ctx.badRequest('Choose at least one student.');
    if (schedules.length > MAX) return ctx.badRequest(`Save up to ${MAX} students at a time.`);
    for (const s of schedules) {
      const issue = problem(s);
      if (issue) return ctx.badRequest(issue);
    }
    const userIds = [...new Set(schedules.map((s: any) => Number(s.userId)))];
    const found = await strapi.db.query('plugin::users-permissions.user').findMany({ select: ['id'], where: { id: { $in: userIds } } });
    if (found.length !== userIds.length) return ctx.badRequest("Some of these students don't have an account. Refresh and try again.");

    const saved = await strapi.db.transaction(async () => {
      const out: string[] = [];
      for (const s of schedules) {
        const userId = Number(s.userId);
        const existing = await strapi.db.query(UID).findMany({ select: ['documentId'], where: { user: { id: userId } } });
        const [keep, ...extra] = existing;
        for (const e of extra) await strapi.documents(UID).delete({ documentId: e.documentId } as any);
        const doc = keep
          ? await strapi.documents(UID).update({ documentId: keep.documentId, data: clean(s) } as any)
          : await strapi.documents(UID).create({ data: { ...clean(s), user: userId } } as any);
        out.push(doc.documentId);
      }
      return out;
    });

    const rows = await strapi.documents(UID).findMany({
      filters: { documentId: { $in: saved } },
      populate: { user: { fields: ['id'] } },
    } as any);
    return this.transformResponse(await this.sanitizeOutput(rows, ctx));
  },

  async create(ctx: any) {
    return ctx.forbidden('Use the personal schedule editor to save schedules.');
  },

  async update(ctx: any) {
    return ctx.forbidden('Use the personal schedule editor to save schedules.');
  },

  async delete(ctx: any) {
    return hasFullAccess(ctx) ? super.delete(ctx) : ctx.forbidden(STAFF_ONLY);
  },
}));
