/**
 * Strapi's own user endpoints let anyone with the permission read or edit ANY account.
 * Students may only read their own account and change their own username and email.
 */

import { getCaller, hasFullAccess } from "../../utils/access";

const STUDENT_FIELDS = ["username", "email"];

export default (plugin: any) => {
  const user = plugin.controllers.user;
  const original = { ...user };

  const isSelf = (ctx: any) => String(ctx.params.id) === String(ctx.state.user?.id);
  const blocked = (ctx: any) =>
    getCaller(ctx) === "guest"
      ? ctx.unauthorized("Please log in to continue.")
      : ctx.forbidden("You can only access your own account.");

  user.findOne = async (ctx: any) =>
    hasFullAccess(ctx) || isSelf(ctx) ? original.findOne(ctx) : blocked(ctx);

  user.update = async (ctx: any) => {
    if (hasFullAccess(ctx)) return original.update(ctx);
    if (!isSelf(ctx)) return blocked(ctx);
    const extra = Object.keys(ctx.request.body ?? {}).filter((key) => !STUDENT_FIELDS.includes(key));
    if (extra.length) return ctx.forbidden("You can only change your username and email here.");
    return original.update(ctx);
  };

  for (const action of ["find", "count", "create", "destroy"]) {
    user[action] = async (ctx: any) => (hasFullAccess(ctx) ? original[action](ctx) : blocked(ctx));
  }

  return plugin;
};
