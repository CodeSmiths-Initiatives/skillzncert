"use client";

import { useEffect } from "react";
import { usePaystackPayment } from "react-paystack";

export type OpenPaystack = (options: {
  config: Parameters<ReturnType<typeof usePaystackPayment>>[0]["config"];
  onSuccess: (response?: { reference?: string }) => void;
  onClose: () => void;
}) => void;

/**
 * Client-only bridge to react-paystack: the hook is called at the top level (as React
 * requires) and the opener is handed to the parent. Loaded with next/dynamic(ssr:false)
 * because react-paystack touches `window`.
 */
export default function PaystackBridge({ publicKey, onReady }: { publicKey: string; onReady: (open: OpenPaystack) => void }) {
  const initializePayment = usePaystackPayment({ publicKey });

  useEffect(() => {
    onReady((options) =>
      initializePayment({
        config: options.config,
        onSuccess: (response?: { reference?: string }) => options.onSuccess(response),
        onClose: options.onClose,
      })
    );
  }, [initializePayment, onReady]);

  return null;
}
