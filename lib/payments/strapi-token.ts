import "server-only";
/**
 * Token for privileged Strapi writes (enrollment paid/batch, payments, payment dues).
 * Server-side only: never import this from a client component.
 * If STRAPI_API_TOKEN is set it is used; otherwise we fall back to the student's own
 * token (today's behaviour). See BACKEND_TODO.md for the permissions this lets you remove.
 */
export function strapiWriteToken(userToken: string): string {
  const serverToken = process.env.STRAPI_API_TOKEN?.trim();
  return serverToken ? serverToken : userToken;
}

/** True when STRAPI_API_TOKEN is set (features that must never fall back to a user's token). */
export function hasServerToken(): boolean {
  return Boolean(process.env.STRAPI_API_TOKEN?.trim());
}
