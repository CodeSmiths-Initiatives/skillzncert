"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, RefreshCw } from "lucide-react";
import { checkPendingPaymentAction, type PendingPaymentCheck } from "@/actions/payment/checkout.actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** One check per page load, shared by Strict Mode's double effects and remounts. */
let check: Promise<PendingPaymentCheck> | null = null;
function checkOnce(fresh = false): Promise<PendingPaymentCheck> {
  if (fresh || !check) {
    check = checkPendingPaymentAction().catch((): PendingPaymentCheck => ({ state: "confirming" }));
  }
  return check;
}

/**
 * Confirms a payment that never came back to our page (bank page, tab unloaded by the phone).
 * Mount it only when the server saw the pending-payment cookie. A confirmed payment opens the
 * normal result page; one Paystack is still processing shows a notice with Refresh; failed or
 * abandoned ones are cleared on the server and show nothing.
 */
export function PendingPaymentNotice({ className }: { className?: string }) {
  const router = useRouter();
  const [state, setState] = useState<PendingPaymentCheck["state"] | "checking">("checking");
  const [refreshing, setRefreshing] = useState(false);

  const handle = useCallback(
    (res: PendingPaymentCheck) => {
      if (res.state === "show") {
        router.replace(`/payment/verify?reference=${encodeURIComponent(res.reference)}`);
        return;
      }
      setState(res.state);
    },
    [router]
  );

  useEffect(() => {
    let live = true;
    checkOnce().then((res) => live && handle(res));
    return () => {
      live = false;
    };
  }, [handle]);

  if (state !== "confirming") return null;

  return (
    <div
      role="status"
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-[14px] border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-[13.5px] text-[#92400e]",
        className
      )}
    >
      <Clock aria-hidden className="size-[18px] shrink-0" />
      <p className="min-w-0 flex-1">
        <b className="block text-[#78350f]">We&apos;re confirming your last payment</b>
        This can take a few minutes. You won&apos;t be charged twice.
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="max-sm:w-full"
        loading={refreshing}
        onClick={() => {
          setRefreshing(true);
          checkOnce(true)
            .then(handle)
            .finally(() => setRefreshing(false));
        }}
      >
        {!refreshing && <RefreshCw />} Refresh
      </Button>
    </div>
  );
}
