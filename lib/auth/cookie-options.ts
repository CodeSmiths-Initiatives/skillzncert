import "server-only";

/**
 * Options shared by the auth cookies (auth_token, auth_user) wherever they are set or deleted.
 * secure is on in production only, so local http://localhost logins keep working.
 */
export const AUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
  secure: process.env.NODE_ENV === "production",
} as const;

/** One week, matching the login session. */
export const AUTH_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;
