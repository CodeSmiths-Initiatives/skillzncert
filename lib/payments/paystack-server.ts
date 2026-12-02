import "server-only";
/**
 * Paystack server API. Uses PAYSTACK_SECRET_KEY, so this module must only be imported
 * by server actions / server code — never by a client component.
 */
const PAYSTACK_API = "https://api.paystack.co";

export type PaystackTransaction = {
  status: string; // success | failed | abandoned | ongoing | pending | processing | queued | reversed
  reference: string;
  amount: number; // kobo
  currency: string;
  paid_at: string | null;
  gateway_response?: string;
  customer?: { email?: string; customer_code?: string };
  metadata?: unknown;
};

export type PaystackVerifyOutcome =
  | { kind: "ok"; data: PaystackTransaction }
  | { kind: "not_found" }
  | { kind: "network" }
  | { kind: "config" };

export async function verifyPaystackTransaction(reference: string): Promise<PaystackVerifyOutcome> {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) return { kind: "config" };

  try {
    const res = await fetch(`${PAYSTACK_API}/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${secret}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: PaystackTransaction } | null;

    if (res.status === 401) return { kind: "config" };
    if (res.status >= 500) return { kind: "network" };
    if (res.status === 404 || (res.status === 400 && /not found/i.test(json?.message ?? ""))) return { kind: "not_found" };
    if (!res.ok || !json?.status || !json.data) return { kind: "not_found" };
    return { kind: "ok", data: json.data };
  } catch {
    return { kind: "network" };
  }
}

/** Paystack returns metadata as an object, or sometimes as a JSON string. */
export function readMetadata(meta: unknown): Record<string, unknown> {
  if (meta && typeof meta === "object") return meta as Record<string, unknown>;
  if (typeof meta === "string") {
    try {
      const parsed = JSON.parse(meta);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}
