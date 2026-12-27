/**
 * support-ticket controller.
 * Students: open tickets, read and reply to their own. Staff: see all, reply, change status.
 * Who wrote each message, and the ticket's owner, always come from the login, never the request.
 */

import { factories } from '@strapi/strapi';
import { findOwn, getCaller, hasFullAccess } from '../../../utils/access';

const UID = 'api::support-ticket.support-ticket';
const MESSAGE = 'api::ticket-message.ticket-message';
const CATEGORIES = ['payment', 'class', 'account', 'data', 'other'];
const STATUSES = ['open', 'answered', 'resolved'];

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

function withMessages(ctx: any) {
  ctx.query = {
    ...ctx.query,
    populate: { messages: { sort: ['createdAt:asc'] }, user: { fields: ['id'] } },
  };
}

export default factories.createCoreController(UID, ({ strapi }) => {
  async function loadTicket(documentId: string) {
    return strapi.db.query(UID).findOne({ where: { documentId }, populate: ['user'] });
  }

  async function sendTicket(controller: any, ctx: any, documentId: string) {
    const ticket = await strapi.documents(UID).findOne({
      documentId,
      populate: { messages: { sort: ['createdAt:asc'] }, user: { fields: ['id'] } },
    } as any);
    return controller.transformResponse(await controller.sanitizeOutput(ticket, ctx));
  }

  return {
    async find(ctx: any) {
      withMessages(ctx);
      if (hasFullAccess(ctx)) return super.find(ctx);
      if (getCaller(ctx) === 'guest') return ctx.unauthorized('Please log in to continue.');
      return findOwn(this, UID, ctx, { user: { id: ctx.state.user.id } });
    },

    async findOne(ctx: any) {
      if (getCaller(ctx) === 'guest') return ctx.unauthorized('Please log in to continue.');
      const ticket = await loadTicket(ctx.params.id);
      if (!ticket || (!hasFullAccess(ctx) && ticket.user?.id !== ctx.state.user.id)) {
        return ctx.notFound('Ticket not found.');
      }
      return sendTicket(this, ctx, ctx.params.id);
    },

    /** A student opens a ticket: { subject, category, message } */
    async create(ctx: any) {
      const user = ctx.state.user;
      if (!user) return ctx.forbidden('Only students can open support tickets.');
      const data = ctx.request.body?.data ?? {};
      const subject = text(data.subject);
      const message = text(data.message);
      if (subject.length < 3 || subject.length > 120) return ctx.badRequest('Add a subject of 3–120 characters.');
      if (!CATEGORIES.includes(data.category)) return ctx.badRequest('Choose a topic.');
      if (message.length < 10 || message.length > 2000) {
        return ctx.badRequest('Describe the problem in 10–2,000 characters.');
      }

      const ticket = await strapi.documents(UID).create({
        data: {
          user: user.id,
          subject,
          category: data.category,
          status: 'open',
          studentName: user.username,
          studentEmail: user.email,
        },
      } as any);
      await strapi.documents(MESSAGE).create({
        data: { ticket: ticket.documentId, from: 'student', body: message, author: user.id },
      } as any);
      ctx.status = 201;
      return sendTicket(this, ctx, ticket.documentId);
    },

    /** POST /support-tickets/:id/reply { message } */
    async reply(ctx: any) {
      const user = ctx.state.user;
      const staff = hasFullAccess(ctx);
      if (!user && !staff) return ctx.unauthorized('Please log in to continue.');
      const message = text(ctx.request.body?.data?.message ?? ctx.request.body?.message);
      if (message.length < 2 || message.length > 2000) return ctx.badRequest('Write a reply of up to 2,000 characters.');

      const ticket = await loadTicket(ctx.params.id);
      if (!ticket || (!staff && ticket.user?.id !== user.id)) return ctx.notFound('Ticket not found.');

      await strapi.documents(MESSAGE).create({
        data: {
          ticket: ticket.documentId,
          from: staff ? 'support' : 'student',
          body: message,
          ...(user ? { author: user.id } : {}),
        },
      } as any);
      await strapi.documents(UID).update({
        documentId: ticket.documentId,
        data: { status: staff ? 'answered' : 'open' },
      } as any);
      return sendTicket(this, ctx, ticket.documentId);
    },

    /** Staff change the status: { status } */
    async update(ctx: any) {
      if (!hasFullAccess(ctx)) return ctx.forbidden('Only Skillz\'n\'Cert staff can change a ticket.');
      const status = ctx.request.body?.data?.status;
      if (!STATUSES.includes(status)) return ctx.badRequest('Choose open, answered or resolved.');
      const ticket = await loadTicket(ctx.params.id);
      if (!ticket) return ctx.notFound('Ticket not found.');
      await strapi.documents(UID).update({ documentId: ticket.documentId, data: { status } } as any);
      return sendTicket(this, ctx, ticket.documentId);
    },

    async delete(ctx: any) {
      if (!hasFullAccess(ctx)) return ctx.forbidden('Please contact support to remove a ticket.');
      const ticket = await strapi.db.query(UID).findOne({ where: { documentId: ctx.params.id }, populate: ['messages'] });
      if (!ticket) return ctx.notFound('Ticket not found.');
      const ids = (ticket.messages ?? []).map((m: any) => m.id);
      const response = await super.delete(ctx);
      if (ids.length) await strapi.db.query(MESSAGE).deleteMany({ where: { id: { $in: ids } } });
      return response;
    },
  };
});
