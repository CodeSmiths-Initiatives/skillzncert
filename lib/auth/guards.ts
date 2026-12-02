import "server-only";
import { getAuthUser, type AuthUser } from "./get-auth-user";
import { isAdmin } from "./roles";

/**
 * Guards for server actions. Server actions are public HTTP endpoints, so every one that
 * reads or writes someone's data must check identity here (verified with Strapi via the
 * token; see verified-user.ts), never trust ids or roles sent from the browser.
 */
export type Guarded =
  | { ok: true; user: AuthUser; token: string }
  | { ok: false; message: string };

export const NOT_SIGNED_IN = "Your session has expired. Please log in again.";
export const ADMINS_ONLY = "Only administrators can do this.";

export async function requireUser(): Promise<Guarded> {
  const { user, token } = await getAuthUser();
  if (!user || !token) return { ok: false, message: NOT_SIGNED_IN };
  return { ok: true, user, token };
}

export async function requireAdmin(): Promise<Guarded> {
  const g = await requireUser();
  if (!g.ok) return g;
  if (!isAdmin(g.user)) {
    console.warn("[guard] blocked non-admin", g.user.id);
    return { ok: false, message: ADMINS_ONLY };
  }
  return g;
}
