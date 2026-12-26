import { findOwn, getCaller, hasFullAccess, ownsRecord } from "./access";

const READ_ONLY = "Payment records can only be changed by Skillz'n'Cert.";

/**
 * Controller for records that belong to a student through `userDocumentId` (which holds the
 * user's numeric id as text). Students can read their own and change none.
 */
export const studentRecordController =
  (uid: string) =>
  (): any => ({
    async find(ctx: any) {
      if (hasFullAccess(ctx)) return super.find(ctx);
      if (getCaller(ctx) === "guest") return ctx.unauthorized("Please log in to continue.");
      return findOwn(this, uid, ctx, { userDocumentId: String(ctx.state.user.id) });
    },

    async findOne(ctx: any) {
      if (hasFullAccess(ctx)) return super.findOne(ctx);
      if (getCaller(ctx) === "guest") return ctx.unauthorized("Please log in to continue.");
      const owner = { userDocumentId: String(ctx.state.user.id) };
      if (!(await ownsRecord(uid, ctx.params.id, owner))) return ctx.notFound("Record not found.");
      return super.findOne(ctx);
    },

    async create(ctx: any) {
      return hasFullAccess(ctx) ? super.create(ctx) : ctx.forbidden(READ_ONLY);
    },

    async update(ctx: any) {
      return hasFullAccess(ctx) ? super.update(ctx) : ctx.forbidden(READ_ONLY);
    },

    async delete(ctx: any) {
      return hasFullAccess(ctx) ? super.delete(ctx) : ctx.forbidden(READ_ONLY);
    },
  });
