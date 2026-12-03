"use server";

import { cookies } from "next/headers";
import { AUTH_COOKIE_MAX_AGE, AUTH_COOKIE_OPTIONS } from "@/lib/auth/cookie-options";
import { getVerifiedUser } from "@/lib/auth/verified-user";
import { PASSWORD_REGEX, MESSAGES } from "@/lib/auth/validation";

/**
 * Change the signed-in user's password with Strapi's /api/auth/change-password
 * (requires the current password). Same password rule as sign-up. Readable errors only.
 */
export async function changePasswordAction(input: {
  currentPassword: string;
  password: string;
  passwordConfirmation: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const { user, token } = await getVerifiedUser().catch(() => ({ user: null, token: null }));
  if (!user || !token) return { ok: false, message: "Your session has expired. Please log in again." };

  const { currentPassword, password, passwordConfirmation } = input ?? ({} as typeof input);
  if (!currentPassword) return { ok: false, message: "Enter your current password." };
  if (typeof password !== "string" || !PASSWORD_REGEX.test(password)) return { ok: false, message: MESSAGES.password };
  if (password !== passwordConfirmation) return { ok: false, message: MESSAGES.confirm };
  if (password === currentPassword) return { ok: false, message: "Your new password must be different from your current one." };

  try {
    const res = await fetch(`${process.env.STRAPI_URL}/api/auth/change-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ currentPassword, password, passwordConfirmation }),
      cache: "no-store",
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const raw = String(json?.error?.message ?? "");
      if (/current password is invalid|invalid.*password/i.test(raw)) return { ok: false, message: "Your current password is incorrect." };
      if (/different/i.test(raw)) return { ok: false, message: "Your new password must be different from your current one." };
      console.error("[changePasswordAction]", res.status, raw);
      return { ok: false, message: "We couldn't change your password. Please try again." };
    }
    // Strapi returns a fresh JWT; keep the session valid
    if (json?.jwt) {
      (await cookies()).set({ name: "auth_token", value: json.jwt, ...AUTH_COOKIE_OPTIONS, maxAge: AUTH_COOKIE_MAX_AGE });
    }
    return { ok: true };
  } catch (error) {
    console.error("[changePasswordAction]", error);
    return { ok: false, message: "We couldn't reach the server. Check your connection and try again." };
  }
}
