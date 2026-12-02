import { redirect } from "next/navigation";
import { getVerifiedUser } from "./verified-user";
import type { AuthUser } from "./get-auth-user";
import { isAdmin } from "./roles";

/**
 * For dashboard pages and layout: the verified user (from Strapi via the token) and whether
 * they are an admin. Redirects to /login when the token is missing, invalid or expired.
 * If Strapi is unreachable, the error propagates to app/dashboard/error.tsx.
 */
export async function requireDashboardUser(): Promise<{ user: AuthUser; admin: boolean; token: string }> {
  const { user, token } = await getVerifiedUser();
  if (!user || !token) redirect("/login?next=%2Fdashboard");
  const plain: AuthUser = { id: user.id, documentId: user.documentId, username: user.username, email: user.email };
  return { user: plain, admin: isAdmin(plain), token };
}
