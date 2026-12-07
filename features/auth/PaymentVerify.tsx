"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, Loader2, Printer, SearchX, WifiOff, XCircle } from "lucide-react";
import { verifyPlanPaymentAction } from "@/actions/payment/checkout.actions";
import { BrandMark } from "@/components/brand/BrandMark";
import { Button } from "@/components/ui/button";
import { site } from "@/lib/config/site";
import { formatNairaFromKobo } from "@/lib/payments/pricing";
import type { VerifyResult } from "@/lib/payments/types";
import { cn } from "@/lib/utils";

/**
 * One verification per reference per page load. The module-level map is shared by
 * React Strict Mode's double effects and any remount, so two calls can never race
 * each other past the duplicate check. (The server also serialises per reference.)
 */
const verifications = new Map<string, Promise<VerifyResult>>();

function verifyOnce(reference: string, fresh = false): Promise<VerifyResult> {
  if (fresh) verifications.delete(reference);
  let job = verifications.get(reference);
  if (!job) {
    job = verifyPlanPaymentAction(reference).catch(
      (): VerifyResult => ({ state: "network_error", reference })
    );
    verifications.set(reference, job);
  }
  return job;
}

type Props = { reference: string | null; cancelled: boolean };

function supportUrl(reference: string) {
  const text = `Hello Skillz'n'Cert, I need help with my payment. Reference: ${reference}`;
  return `${site.whatsapp.url}?text=${encodeURIComponent(text)}`;
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function PaymentResult({ reference, cancelled }: Props) {
  const [result, setResult] = useState<VerifyResult | null>(
    reference ? null : { state: cancelled ? "failed" : "not_found", reference: "", cancelled }
  );
  const started = useRef(false);

  const run = useCallback(
    (fresh: boolean) => {
      if (!reference) return;
      setResult(null);
      verifyOnce(reference, fresh).then(setResult);
    },
    [reference]
  );

  useEffect(() => {
    if (!reference || started.current) return;
    started.current = true;
    verifyOnce(reference).then(setResult);
  }, [reference]);

  return (
    <div className="min-h-screen bg-background">
      <header className="flex h-[70px] items-center border-b border-line bg-surface gutter-x [--gx:1rem] sm:[--gx:2rem]">
        <BrandMark subtitle="Student Portal" />
      </header>
      <main className="grid min-h-[calc(100dvh-70px)] place-items-center pb-[max(2rem,calc(env(safe-area-inset-bottom)+1rem))] pt-8 gutter-x [--gx:1.25rem]">
        <div className="w-full max-w-[520px] overflow-hidden rounded-card border border-line bg-surface text-center shadow-soft print:border-0 print:shadow-none">
          {!result ? <Checking /> : <Outcome result={result} cancelledHint={cancelled} onRetry={() => run(true)} />}
        </div>
      </main>
    </div>
  );
}

function Checking() {
  return (
    <div className="px-9 py-12" role="status" aria-live="polite">
      <Loader2 className="mx-auto mb-5 size-14 animate-spin text-brand" aria-hidden />
      <h1 className="text-[22px] font-bold tracking-[-.5px] text-ink">Confirming your payment…</h1>
      <p className="mt-2 text-ink-2">We&apos;re checking with Paystack. Please don&apos;t close this page.</p>
    </div>
  );
}

function Icon({ tone, children }: { tone: "ok" | "bad" | "warn"; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "mx-auto mb-5 grid size-[84px] place-items-center rounded-full",
        tone === "ok" && "bg-brand-soft text-brand",
        tone === "bad" && "bg-accent-red-soft text-accent-red",
        tone === "warn" && "bg-warn-soft text-warn"
      )}
    >
      {children}
    </div>
  );
}

function Shell({
  tone,
  icon,
  title,
  children,
  actions,
  reference,
}: {
  tone: "ok" | "bad" | "warn";
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  actions: React.ReactNode;
  reference?: string;
}) {
  return (
    <>
      <div aria-hidden className={cn("h-1", tone === "ok" ? "brand-stripe" : tone === "bad" ? "bg-accent-red" : "bg-warn")} />
      <div className="px-6 pb-7 pt-10 sm:px-9" role={tone === "ok" ? "status" : "alert"}>
        <Icon tone={tone}>{icon}</Icon>
        <h1 className="text-[26px] font-bold tracking-[-.6px] text-ink">{title}</h1>
        <div className="mb-[22px] mt-2 leading-[1.55] text-ink-2">{children}</div>
        <div className="flex flex-col gap-2.5 print:hidden">{actions}</div>
      </div>
      <div className="border-t border-line bg-surface-2 p-4 text-[12.5px] text-ink-3 print:hidden">
        Questions?{" "}
        <a href={reference ? supportUrl(reference) : site.whatsapp.askUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center">
          Ask us on WhatsApp
        </a>{" "}
        or call {site.phone}
      </div>
    </>
  );
}

function RefBox({ reference }: { reference: string }) {
  return (
    <div className="mt-4 rounded-xl border border-line bg-surface-2 px-4 py-3 text-left text-[13px]">
      <span className="block text-[11px] font-bold uppercase tracking-[.5px] text-ink-3">Payment reference</span>
      <span className="select-all font-mono text-sm font-semibold text-ink">{reference}</span>
    </div>
  );
}

function Outcome({ result, cancelledHint, onRetry }: { result: VerifyResult; cancelledHint: boolean; onRetry: () => void }) {
  const tryAgain = (
    <Button asChild size="lg" className="w-full">
      <Link href="/payment">Try again</Link>
    </Button>
  );

  switch (result.state) {
    case "success": {
      const r = result.receipt;
      const rows: [string, string][] = [
        ["Plan", `${r.planName} · ${r.categoryLabel}`],
        ...(r.instalmentNumber ? ([["Instalment", `${r.instalmentNumber} of ${r.totalInstalments}`]] as [string, string][]) : []),
        ["Amount paid", `${formatNairaFromKobo(r.amountKobo)} (incl. processing fee)`],
        ["Paid on", formatDateTime(r.paidAt)],
        ["Reference", r.reference],
        ...(r.batchName ? ([["Batch", r.batchName]] as [string, string][]) : []),
        ...(r.nextPaymentDate
          ? ([["Next payment", `${new Date(r.nextPaymentDate).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} · instalment ${(r.instalmentNumber ?? 1) + 1} of ${r.totalInstalments}`]] as [string, string][])
          : []),
        ...(r.customerCode ? ([["Paystack customer", r.customerCode]] as [string, string][]) : []),
      ];
      return (
        <Shell
          tone="ok"
          icon={<CheckCircle2 className="size-11" />}
          title={r.instalmentNumber ? `Instalment ${r.instalmentNumber} of ${r.totalInstalments} paid` : "Payment successful"}
          reference={r.reference}
          actions={
            <>
              <Button asChild size="lg" className="w-full">
                <Link href={r.instalmentNumber ? "/dashboard/payments" : "/dashboard"}>
                  {r.instalmentNumber ? "Back to my payments" : "Go to my dashboard"}
                </Link>
              </Button>
              <Button variant="outline" className="w-full" onClick={() => window.print()}>
                <Printer /> Print receipt
              </Button>
            </>
          }
        >
          <p>
            {r.instalmentNumber ? "Thank you! Your instalment has been recorded." : "Welcome aboard! Your enrolment is confirmed."}{" "}
            Paystack has emailed a receipt to <b className="text-ink [overflow-wrap:anywhere]">{r.email}</b>.
          </p>
          <dl className="mt-4 rounded-[14px] border border-line bg-surface-2 px-[18px] py-1.5 text-left">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-line-2 py-2.5 text-[13px] last:border-0">
                <dt className="shrink-0 text-ink-3">{k}</dt>
                <dd className="min-w-0 text-right font-semibold text-ink [overflow-wrap:anywhere]">{v}</dd>
              </div>
            ))}
          </dl>
        </Shell>
      );
    }

    case "failed": {
      const cancelled = result.cancelled || cancelledHint;
      return (
        <Shell
          tone="bad"
          icon={<XCircle className="size-11" />}
          title={cancelled ? "Payment cancelled" : "Payment failed"}
          reference={result.reference || undefined}
          actions={
            <>
              {tryAgain}
              <Button asChild variant="outline" className="w-full">
                <Link href="/applicationLanding">Back to application</Link>
              </Button>
            </>
          }
        >
          <p>
            {cancelled
              ? "The payment window was closed before the payment finished. You have not been charged."
              : "Your bank declined the payment or it didn't go through. You have not been charged. Please try again or use a different card."}
          </p>
        </Shell>
      );
    }

    case "not_found":
      if (cancelledHint) return <Outcome result={{ state: "failed", reference: result.reference, cancelled: true }} cancelledHint onRetry={onRetry} />;
      return (
        <Shell
          tone="warn"
          icon={<SearchX className="size-11" />}
          title="Payment not found"
          reference={result.reference || undefined}
          actions={
            <>
              {tryAgain}
              <Button asChild variant="outline" className="w-full">
                <Link href="/dashboard">Go to my dashboard</Link>
              </Button>
            </>
          }
        >
          <p>
            We couldn&apos;t find a payment for your account with this reference. If money was taken from your account,
            contact support and quote the reference below.
          </p>
          {result.reference && <RefBox reference={result.reference} />}
        </Shell>
      );

    case "mismatch":
      return (
        <Shell
          tone="warn"
          icon={<AlertTriangle className="size-11" />}
          title="We need to check this payment"
          reference={result.reference}
          actions={
            <Button asChild size="lg" className="w-full">
              <a href={supportUrl(result.reference)} target="_blank" rel="noopener noreferrer">
                Contact support
              </a>
            </Button>
          }
        >
          <p>
            Your payment went through, but the amount doesn&apos;t match the plan, so we haven&apos;t confirmed your enrolment
            yet. Please contact support with your reference and we&apos;ll sort it out.
          </p>
          <RefBox reference={result.reference} />
        </Shell>
      );

    case "duplicate":
      return (
        <Shell
          tone="warn"
          icon={<AlertTriangle className="size-11" />}
          title="This instalment was already paid"
          reference={result.reference}
          actions={
            <Button asChild size="lg" className="w-full">
              <a href={supportUrl(result.reference)} target="_blank" rel="noopener noreferrer">
                Contact support for a refund
              </a>
            </Button>
          }
        >
          <p>
            We received this payment, but the instalment had already been paid. We&apos;ve recorded it and flagged it for
            a refund. Please contact support with your reference.
          </p>
          <RefBox reference={result.reference} />
        </Shell>
      );

    case "pending":
      return (
        <Shell
          tone="warn"
          icon={<Clock className="size-11" />}
          title="Still confirming your payment"
          reference={result.reference}
          actions={
            <Button size="lg" className="w-full" onClick={onRetry}>
              Check again
            </Button>
          }
        >
          <p>Paystack hasn&apos;t confirmed this payment yet. This usually takes a few seconds.</p>
          <RefBox reference={result.reference} />
        </Shell>
      );

    case "network_error":
      return (
        <Shell
          tone="warn"
          icon={<WifiOff className="size-11" />}
          title="We couldn't confirm your payment"
          reference={result.reference}
          actions={
            <Button size="lg" className="w-full" onClick={onRetry}>
              Try again
            </Button>
          }
        >
          <p>
            We couldn&apos;t reach the payment service. Check your connection and try again. If you were charged,
            don&apos;t pay again: retrying is safe and won&apos;t charge you twice.
          </p>
          <RefBox reference={result.reference} />
        </Shell>
      );

    case "error":
      return (
        <Shell
          tone="warn"
          icon={<AlertTriangle className="size-11" />}
          title="Almost there"
          reference={result.reference}
          actions={
            <Button size="lg" className="w-full" onClick={onRetry}>
              Try again
            </Button>
          }
        >
          <p>{result.message} Retrying is safe and won&apos;t charge you again.</p>
          <RefBox reference={result.reference} />
        </Shell>
      );

    case "unauthenticated":
      return (
        <Shell
          tone="warn"
          icon={<AlertTriangle className="size-11" />}
          title="Please log in again"
          reference={result.reference}
          actions={
            <Button asChild size="lg" className="w-full">
              <Link href={`/login?next=${encodeURIComponent(`/payment/verify?reference=${result.reference}`)}`}>Log in</Link>
            </Button>
          }
        >
          <p>Your session has expired. Log in and we&apos;ll finish confirming your payment.</p>
        </Shell>
      );
  }
}
