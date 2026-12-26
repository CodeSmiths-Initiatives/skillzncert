/**
 * Who is calling the content API, and which records they may touch.
 *
 * - server: the Next.js server, using STRAPI_API_TOKEN. The token's own permissions apply.
 * - admin:  a staff login. Same rule as ADMIN_USER_IDS in the frontend (lib/auth/roles.ts).
 * - student: any other logged-in user. Limited to their own records.
 * - guest:  not logged in.
 */

export type Caller = "server" | "admin" | "student" | "guest";

function adminUserIds(): number[] {
  return (process.env.ADMIN_USER_IDS || "1")
    .split(",")
    .map((id) => Number(id.trim()))
    .filter((id) => Number.isInteger(id) && id > 0);
}

export function getCaller(ctx: any): Caller {
  if (ctx.state?.auth?.strategy?.name === "api-token") return "server";
  const user = ctx.state?.user;
  if (!user) return "guest";
  return adminUserIds().includes(Number(user.id)) ? "admin" : "student";
}

/** True for callers that are not limited to their own records. */
export function hasFullAccess(ctx: any): boolean {
  const caller = getCaller(ctx);
  return caller === "server" || caller === "admin";
}

/** Runs a core "find", limited to records that match `owner`, whatever filters were sent. */
export async function findOwn(controller: any, uid: any, ctx: any, owner: Record<string, unknown>) {
  await controller.validateQuery(ctx);
  const query = await controller.sanitizeQuery(ctx);
  const filters = query.filters ? { $and: [query.filters, owner] } : owner;

  const service = strapi.service(uid) as any;
  const { results, pagination } = await service.find({ ...query, filters });
  const data = await controller.sanitizeOutput(results, ctx);
  return controller.transformResponse(data, { pagination });
}

/** Does the record exist and match `owner`? */
export async function ownsRecord(uid: any, documentId: string, owner: Record<string, unknown>): Promise<boolean> {
  const record = await strapi.db.query(uid).findOne({
    select: ["id"],
    where: { $and: [{ documentId }, owner] },
  });
  return Boolean(record);
}
