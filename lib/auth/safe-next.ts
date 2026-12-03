/**
 * Validates a post-login destination from ?next=. Only internal paths are allowed:
 * must start with "/", must not start with "//" or "/\" (protocol-relative / browser quirk),
 * and must not point back at the auth pages. Returns null when it isn't safe.
 */
const AUTH_PATHS = ["/login", "/register", "/forgetPassword"];

export function safeNextPath(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const next = raw.trim();
  if (!next.startsWith("/")) return null;
  if (next.startsWith("//") || next.startsWith("/\\")) return null;
  if (/[\u0000-\u001f]/.test(next)) return null;
  const path = next.split(/[?#]/)[0];
  if (AUTH_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) return null;
  return next;
}

/** First value of a search param (Next passes string | string[] | undefined). */
export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
