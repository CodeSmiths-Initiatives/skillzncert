import { getVerifiedUser, VerifyUnavailableError } from "./verified-user";

export type AuthUser = {
  id: number;
  documentId: string;
  username: string;
  email: string;
};

/**
 * The signed-in user, verified with Strapi on every request (see verified-user.ts).
 * Kept for existing callers; it no longer reads the auth_user cookie (which the browser
 * can edit). Returns { user: null, token: null } when not logged in or the token is invalid.
 * If Strapi is unreachable it also returns nulls (callers treat that as "please log in"),
 * except pages under /dashboard, which use getVerifiedUser() and show a "can't reach
 * server" error instead.
 */
export async function getAuthUser(): Promise<{ user: AuthUser | null; token: string | null }> {
  try {
    const { user, token } = await getVerifiedUser();
    if (!user || !token) return { user: null, token: null };
    return {
      token,
      user: { id: user.id, documentId: user.documentId, username: user.username, email: user.email },
    };
  } catch (error) {
    if (error instanceof VerifyUnavailableError) return { user: null, token: null };
    throw error;
  }
}
