/**
 * Turns errors from Strapi / the network into messages a student can act on.
 * Anything not recognised falls back to a plain sentence — raw validation output
 * (e.g. "3 errors occurred", "password must be at least 6 characters") never reaches the UI.
 */
export type AuthErrorContext = "login" | "signup" | "forgot" | "reset";

const KNOWN: [RegExp, string][] = [
  [/invalid identifier or password/i, "Those login details don't match our records. Check your email or username and password, then try again."],
  [/not confirmed/i, "Please confirm your email address first. Check your inbox for the confirmation link."],
  [/blocked/i, "This account has been blocked. Please contact support for help."],
  [
    /(email|username).*(already taken|already exists|already in use)|already taken/i,
    "An account with that email or username already exists. Try logging in instead.",
  ],
  [/register action is currently disabled/i, "New sign-ups are paused right now. Please try again later."],
  [
    /incorrect code|invalid code|code.*(expired|invalid)/i,
    "That reset code is invalid or has expired. Request a new code and try again.",
  ],
  [/passwords do not match/i, "The two passwords don't match."],
  [/too many requests|rate limit/i, "Too many attempts. Please wait a few minutes and try again."],
  [
    /fetch failed|econnrefused|enotfound|etimedout|network|failed to parse url|timeout/i,
    "We couldn't reach the server. Check your connection and try again.",
  ],
];

const FALLBACK: Record<AuthErrorContext, string> = {
  login: "We couldn't log you in. Please try again.",
  signup: "We couldn't create your account. Please check your details and try again.",
  forgot: "We couldn't send the reset code. Please try again.",
  reset: "We couldn't reset your password. Please try again.",
};

export function friendlyAuthError(context: AuthErrorContext, error: unknown): string {
  const raw =
    error instanceof Error ? `${error.message} ${(error.cause as Error | undefined)?.message ?? ""}` : String(error ?? "");
  for (const [pattern, message] of KNOWN) if (pattern.test(raw)) return message;
  return FALLBACK[context];
}
