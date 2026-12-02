"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { startInstalmentCheckoutAction } from "@/actions/payment/checkout.actions";
import { getUserPaymentDues } from "@/actions/payment/payment-dues.actions";
import { getUserPayments } from "@/actions/payment/get-user-payments.actions";
import type { OpenPaystack } from "@/features/payment/PaystackBridge";
import type { PaymentDueData } from "@/lib/services/payment-due.service";
import type { PaymentData } from "@/lib/services/payment.service";

/**
 * Student payments: the data loading from the old PaymentsSection (same server actions,
 * scoped to the signed-in user on the server), plus instalment checkout through the
 * verified server flow (startInstalmentCheckoutAction → Paystack → /payment/verify).
 */
export function useStudentPayments() {
  const router = useRouter();
  const [payments, setPayments] = useState<PaymentData[]>([]);
  const [dues, setDues] = useState<PaymentDueData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const openPaystack = useRef<OpenPaystack | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [p, d] = await Promise.all([getUserPayments(), getUserPaymentDues()]);
      if (!p.success) throw new Error("payments");
      setPayments([...p.data].sort((a, b) => +new Date(b.paymentDate) - +new Date(a.paymentDate)));
      setDues(d.success ? d.data : []);
    } catch {
      setError("We couldn't load your payments. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const pendingDues = dues
    .filter((d) => d.status === "pending" || d.status === "overdue")
    .sort((a, b) => a.installmentNumber - b.installmentNumber || +new Date(a.dueDate) - +new Date(b.dueDate));
  const paidDues = dues.filter((d) => d.status === "paid");
  const nextDue = pendingDues[0] ?? null;
  const planPayment = [...payments].reverse().find((p) => p.planId && !/installment/i.test(p.planName ?? ""));
  const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const totalInstalments = nextDue?.totalInstallments ?? paidDues[0]?.totalInstallments ?? (planPayment ? 1 : 0);
  const instalmentsPaid = planPayment ? 1 + paidDues.length : 0;

  const onPaystackReady = useCallback((open: OpenPaystack) => {
    openPaystack.current = open;
  }, []);

  /** Pay an instalment: only the earliest pending one (also enforced on the server). */
  const payInstalment = (due: PaymentDueData) => {
    setPayError(null);
    if (!process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY) {
      setPayError("Online payment is temporarily unavailable. Please try again later or contact support.");
      return;
    }
    setPayingId(due.documentId);
    startTransition(async () => {
      const res = await startInstalmentCheckoutAction(due.documentId);
      if (!res.ok) {
        setPayError(res.message);
        setPayingId(null);
        return;
      }
      const open = openPaystack.current;
      if (!open) {
        setPayError("The secure payment window is still loading. Please try again in a moment.");
        setPayingId(null);
        return;
      }
      const verifyUrl = `/payment/verify?reference=${encodeURIComponent(res.checkout.reference)}`;
      let succeeded = false;
      open({
        config: res.checkout,
        onSuccess: () => {
          succeeded = true;
          router.push(verifyUrl);
        },
        onClose: () => {
          setPayingId(null);
          if (!succeeded) router.push(`${verifyUrl}&status=cancelled`);
        },
      });
    });
  };

  return {
    payments,
    dues,
    pendingDues,
    paidDues,
    nextDue,
    planPayment,
    totalPaid,
    totalInstalments,
    instalmentsPaid,
    loading,
    error,
    reload: load,
    payInstalment,
    payError,
    payingId: isPending || payingId ? payingId : null,
    onPaystackReady,
  };
}

export type StudentPaymentsApi = ReturnType<typeof useStudentPayments>;
