import "server-only";

/**
 * Token for admin-wide Strapi reads (all enrollments, payments, dues, audit logs, metrics).
 * Call ONLY after requireAdmin()/isAdmin() on a user from getVerifiedUser().
 * Uses STRAPI_API_TOKEN when set, so the Authenticated role no longer needs
 * site-wide "find" permissions (see BACKEND_TODO.md); otherwise the admin's own token.
 * Students' reads of their own records keep using their own token.
 */
export function adminReadToken(adminUserToken: string): string {
  const serverToken = process.env.STRAPI_API_TOKEN?.trim();
  return serverToken ? serverToken : adminUserToken;
}
