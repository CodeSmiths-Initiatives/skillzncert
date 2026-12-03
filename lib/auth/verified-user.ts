import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import type { AuthUser } from "./get-auth-user";

/**
 * Server-only identity check. The user comes from Strapi (/api/users/me) using the
 * auth_token cookie — never from the auth_user cookie, which the browser can edit.
 * Cached per request with React cache, so many checks in one request make one call.
 *
 * Returns null when there is no token or Strapi rejects it (invalid/expired → logged out).
 * Throws VerifyUnavailableError when Strapi can't be reached, so callers don't log a
 * student out just because the server is briefly down.
 */
export type VerifiedUser = AuthUser & {
  role: { type: string; name: string } | null;
  blocked: boolean;
};

export class VerifyUnavailableError extends Error {
  constructor(message = "We couldn't reach the server to confirm your session.") {
    super(message);
    this.name = "VerifyUnavailableError";
  }
}

const fetchMe = cache(async (token: string): Promise<VerifiedUser | null> => {
  let res: Response;
  try {
    res = await fetch(`${process.env.STRAPI_URL}/api/users/me?populate=role`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error("[getVerifiedUser] Strapi unreachable", error);
    throw new VerifyUnavailableError();
  }

  if (res.status === 401 || res.status === 403) return null;
  if (!res.ok) {
    console.error("[getVerifiedUser] unexpected status", res.status);
    throw new VerifyUnavailableError();
  }

  const me = await res.json().catch(() => null);
  if (!me || typeof me.id !== "number" || me.blocked) return null;

  return {
    id: me.id,
    documentId: String(me.documentId ?? me.id),
    username: String(me.username ?? ""),
    email: String(me.email ?? ""),
    role: me.role ? { type: String(me.role.type ?? ""), name: String(me.role.name ?? "") } : null,
    blocked: Boolean(me.blocked),
  };
});

export const getVerifiedUser = cache(async (): Promise<{ user: VerifiedUser | null; token: string | null }> => {
  const token = (await cookies()).get("auth_token")?.value ?? null;
  if (!token) return { user: null, token: null };
  const user = await fetchMe(token);
  return user ? { user, token } : { user: null, token: null };
});
