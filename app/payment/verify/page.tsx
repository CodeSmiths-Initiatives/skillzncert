import type { Metadata } from "next";
import PaymentResult from "@/features/auth/PaymentVerify";
import { firstParam } from "@/lib/auth/safe-next";

export const metadata: Metadata = { title: "Payment" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Only the reference (and a "cancelled" hint) is read from the URL. Verification runs in a
 * server action (POST) from the client, never during this GET render, so prefetches and
 * reloads can't trigger payment side effects.
 */
export default async function PaymentVerifyPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const reference = firstParam(params.reference)?.trim() || null;
  const status = firstParam(params.status);
  return <PaymentResult reference={reference} cancelled={status === "cancelled" || status === "failed"} />;
}
