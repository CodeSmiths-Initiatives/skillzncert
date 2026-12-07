import "server-only";
import { cookies } from "next/headers";
import { AUTH_COOKIE_OPTIONS } from "@/lib/auth/cookie-options";

/**
 * The last checkout reference started on this device, so a payment that never returned to
 * our page (bank page, tab unloaded by the phone) can be confirmed on the next visit.
 * The value is only a hint: it is always re-verified with Paystack, and the verification
 * checks the payment belongs to the logged-in student. Stored as "<userId>:<reference>".
 */
export const PENDING_REF_COOKIE = "snc_pending_ref";
const MAX_AGE = 60 * 60 * 24; // 24 hours
const REFERENCE_PATTERN = /^[A-Za-z0-9._=-]{6,100}$/;

export async function setPendingReference(userId: number | string, reference: string): Promise<void> {
  (await cookies()).set({ name: PENDING_REF_COOKIE, value: `${userId}:${reference}`, ...AUTH_COOKIE_OPTIONS, maxAge: MAX_AGE });
}

export async function clearPendingReference(): Promise<void> {
  (await cookies()).delete({ name: PENDING_REF_COOKIE, ...AUTH_COOKIE_OPTIONS });
}

/** True when a pending reference cookie exists (cheap check for server components). */
export async function hasPendingReference(): Promise<boolean> {
  return (await cookies()).has(PENDING_REF_COOKIE);
}

/** The pending reference for this user, or null (missing, malformed or another user's). */
export async function readPendingReference(userId: number | string): Promise<{ reference: string | null; stale: boolean }> {
  const raw = (await cookies()).get(PENDING_REF_COOKIE)?.value;
  if (!raw) return { reference: null, stale: false };
  const sep = raw.indexOf(":");
  const owner = sep > 0 ? raw.slice(0, sep) : "";
  const reference = sep > 0 ? raw.slice(sep + 1) : "";
  if (owner !== String(userId) || !REFERENCE_PATTERN.test(reference)) return { reference: null, stale: true };
  return { reference, stale: false };
}
