"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, CreditCard, GraduationCap, Lock, ShieldCheck } from "lucide-react";
import { startPlanCheckoutAction } from "@/actions/payment/checkout.actions";
import { BrandMark } from "@/components/brand/BrandMark";
import { FormAlert } from "@/components/form/FormAlert";
import { Button } from "@/components/ui/button";
import { PLAN_CATEGORY_INFO, sharedFeatures } from "@/lib/landing/plans";
import { CATEGORY_LABELS, PLATFORM_FEE_KOBO, expectedFirstChargeKobo, formatNairaFromKobo } from "@/lib/payments/pricing";
import type { PlanCategory, PlanTier } from "@/lib/plan-intent";
import { cn } from "@/lib/utils";
import type { OpenPaystack } from "@/features/payment/PaystackBridge";
import { PendingPaymentNotice } from "@/features/payment/PendingPaymentNotice";

const PaystackBridge = dynamic(() => import("@/features/payment/PaystackBridge"), { ssr: false });

const MEDALS: Record<PlanTier, { letter: string; bg: string }> = {
  gold: { letter: "G", bg: "linear-gradient(145deg,#f7d774,#c9972b)" },
  silver: { letter: "S", bg: "linear-gradient(145deg,#dfe5ea,#8f9aa3)" },
  bronze: { letter: "B", bg: "linear-gradient(145deg,#f0b98c,#a8632f)" },
};

type Props = {
  userEmail: string;
  /** Preselects the tab/plan chosen on the landing page (?category=&plan=) or from the application. */
  initialCategory?: PlanCategory;
  initialPlan?: PlanTier;
  /** Category from the student's application (shows "For you"). */
  appliedCategory?: PlanCategory;
  /** A checkout from this device hasn't been confirmed yet. */
  hasPendingPayment?: boolean;
};

const clean = (f: string) => f.replace(/\.$/, "");

function monthLabel(offsetMonths: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + offsetMonths);
  return d.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
}

export default function PaymentPage({ userEmail, initialCategory, initialPlan, appliedCategory, hasPendingPayment }: Props) {
  const router = useRouter();
  const [category, setCategory] = useState<PlanCategory>(initialCategory ?? appliedCategory ?? "online");
  const info = PLAN_CATEGORY_INFO.find((c) => c.category === category) ?? PLAN_CATEGORY_INFO[0];
  const [tier, setTier] = useState<PlanTier>(
    initialPlan && info.plans.some((p) => p.tier === initialPlan) ? initialPlan : info.plans[0].tier
  );
  const selected = info.plans.find((p) => p.tier === tier) ?? info.plans[0];
  const plan = selected.config;

  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const [isPending, startTransition] = useTransition();
  const openPaystack = useRef<OpenPaystack | null>(null);
  const onReady = useCallback((open: OpenPaystack) => {
    openPaystack.current = open;
  }, []);

  // On phones "Pay now" lives in the bottom bar, far from the summary: bring any error into view
  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [error]);

  const publicKey = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY ?? "";
  const totalToday = expectedFirstChargeKobo(plan);
  const included = [...sharedFeatures(info).map(clean), "Certificate for each module"].slice(0, 4);

  const changeCategory = (c: PlanCategory) => {
    setCategory(c);
    const next = PLAN_CATEGORY_INFO.find((i) => i.category === c);
    if (next && !next.plans.some((p) => p.tier === tier)) setTier(next.plans[0].tier);
    setError(null);
  };

  const pay = () => {
    setError(null);
    if (!publicKey) {
      setError("Online payment is temporarily unavailable. Please try again later or contact support.");
      return;
    }
    startTransition(async () => {
      const res = await startPlanCheckoutAction({ category, tier: selected.tier });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      const open = openPaystack.current;
      if (!open) {
        setError("The secure payment window is still loading. Please try again in a moment.");
        return;
      }
      const { reference, ...rest } = res.checkout;
      const verifyUrl = `/payment/verify?reference=${encodeURIComponent(reference)}`;
      let succeeded = false;
      setOpening(true);
      open({
        config: { ...rest, reference },
        onSuccess: () => {
          succeeded = true;
          router.replace(verifyUrl);
        },
        onClose: () => {
          setOpening(false);
          // Closed without paying: the result page confirms with Paystack and shows "cancelled"
          if (!succeeded) router.push(`${verifyUrl}&status=cancelled`);
        },
      });
    });
  };

  const busy = isPending || opening;
  const payLabel = busy ? "Opening secure checkout…" : `Pay ${formatNairaFromKobo(totalToday)}`;

  return (
    <div className="min-h-screen bg-background pb-[calc(7rem+env(safe-area-inset-bottom))] lg:pb-10">
      {publicKey && <PaystackBridge publicKey={publicKey} onReady={onReady} />}

      <header className="sticky top-0 z-30 flex h-[70px] items-center gap-4 border-b border-line bg-glass backdrop-blur-md gutter-x [--gx:1rem] sm:[--gx:2rem]">
        <BrandMark subtitle="Student Portal" />
        <Link href="/applicationLanding" className="ml-auto inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline pointer-coarse:min-h-11">
          <ArrowLeft className="size-4" /> Back to application
        </Link>
      </header>

      <main className="mx-auto max-w-[1180px] pt-7 gutter-x [--gx:1rem] sm:[--gx:2rem]">
        {/* Head */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <span className="inline-flex items-center rounded-full bg-accent-red-soft px-2.5 py-1 text-xs font-bold text-accent-red">
              Step 4 of 4 · Payment
            </span>
            <h1 className="mb-1 mt-2.5 text-[30px] font-bold tracking-[-.8px] text-ink">Choose your plan</h1>
            <p className="max-w-[520px] text-ink-2">
              Pick a plan, check your total, and pay securely. You can pay once or in instalments.
            </p>
          </div>
          <div className="grid w-[260px] grid-cols-4 gap-1.5" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <i key={i} className={cn("h-[5px] rounded-full", i === 3 ? "bg-gradient-to-r from-[#e05a5a] to-accent-red" : "bg-gradient-to-r from-[#3a8a92] to-brand")} />
            ))}
          </div>
        </div>

        {hasPendingPayment && <PendingPaymentNotice className="mt-5" />}

        {appliedCategory && (
          <div className="mt-5 flex items-center gap-3 rounded-[14px] border border-[#cde2e4] bg-brand-soft px-4 py-3 text-[13.5px] text-brand-dark">
            <GraduationCap aria-hidden className="size-[18px] shrink-0" />
            <span>
              Your application category is <b>{CATEGORY_LABELS[appliedCategory]}</b>, so we&apos;ve marked those plans
              &ldquo;For you&rdquo;.
            </span>
          </div>
        )}

        {/* Tabs */}
        <div role="tablist" aria-label="Plan category" className={cn(
            "my-5 grid w-full gap-1 rounded-[14px] border border-line bg-surface p-[5px] shadow-soft",
            // Stacked below 640px; four tabs go 2 x 2 until 1024px
            PLAN_CATEGORY_INFO.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3"
          )}
        >
          {PLAN_CATEGORY_INFO.map((c) => {
            const on = c.category === category;
            return (
              <button
                key={c.category}
                role="tab"
                type="button"
                aria-selected={on}
                onClick={() => changeCategory(c.category)}
                className={cn(
                  "min-h-11 rounded-[10px] px-3 py-2.5 text-center text-[13px] font-bold transition sm:text-sm",
                  on ? "bg-brand text-white shadow-[0_6px_14px_-6px_rgba(26,92,99,.8)]" : "text-ink-2 hover:text-ink"
                )}
              >
                {c.tabLabel}
                {c.category === appliedCategory && (
                  <span className={cn("ml-1.5 inline-block rounded-md px-1.5 py-0.5 align-[1px] text-[10px] font-extrabold uppercase tracking-[.4px]", on ? "bg-white text-accent-red" : "bg-accent-red text-white")}>
                    For you
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="grid items-start gap-[22px] lg:grid-cols-[minmax(0,1fr)_380px]">
          {/* Plans */}
          <div className="flex min-w-0 flex-col gap-3.5">
            <div role="radiogroup" aria-label={`${info.fullLabel}s`} className="flex flex-col gap-3.5">
              {info.plans.map(({ tier: t, config }) => {
                const sel = t === selected.tier;
                const parts = config.installments.count;
                return (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={sel}
                    onClick={() => {
                      setTier(t);
                      setError(null);
                    }}
                    className={cn(
                      "relative grid grid-cols-[auto_1fr] items-center gap-x-[18px] gap-y-4 rounded-card border-2 bg-surface px-[22px] py-5 text-left shadow-soft transition sm:grid-cols-[auto_1fr_auto]",
                      sel
                        ? "border-brand bg-[linear-gradient(100deg,var(--surface)_60%,var(--brand-soft))] shadow-[0_0_0_5px_rgba(26,92,99,.1)]"
                        : "border-line hover:-translate-y-px hover:border-[#b8d3d5]"
                    )}
                  >
                    {t === "gold" && (
                      <span className="absolute -top-[11px] right-5 rounded-full bg-accent-red px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-[.4px] text-white">
                        Best value
                      </span>
                    )}
                    <span className={cn("grid size-6 place-items-center rounded-full border-2 transition", sel ? "border-brand bg-brand" : "border-[#cbd5e1]")}>
                      {sel && <span className="size-[9px] rounded-full bg-white" />}
                    </span>
                    <span className="flex min-w-0 items-center gap-3.5">
                      <span className="grid size-11 shrink-0 place-items-center rounded-full text-[15px] font-extrabold text-white shadow-[inset_0_-3px_0_rgba(0,0,0,.12)]" style={{ background: MEDALS[t].bg }}>
                        {MEDALS[t].letter}
                      </span>
                      <span className="min-w-0">
                        <b className="block text-[17px] text-ink">{config.name}</b>
                        <span className="mt-0.5 block text-[12.5px] text-ink-3">{config.description}</span>
                      </span>
                    </span>
                    <span className="col-span-2 text-left sm:col-span-1 sm:text-right">
                      <b className="block whitespace-nowrap text-2xl tracking-[-.6px] text-ink">
                        {formatNairaFromKobo(config.installments.firstPayment)}
                      </b>
                      <small className="text-xs text-ink-3 sm:whitespace-nowrap">
                        {parts > 1
                          ? `× ${parts} · every ${config.installments.intervalMonths} months · total ${formatNairaFromKobo(config.amount)}`
                          : "one-time payment"}
                      </small>
                    </span>
                    <span className="col-span-2 flex flex-wrap gap-1.5 sm:col-start-2 sm:col-end-4">
                      {config.features.map((f) => (
                        <span key={f} className={cn("inline-flex items-center gap-[5px] rounded-full border border-line-2 px-[9px] py-1 text-xs font-semibold text-ink-2", sel ? "bg-surface" : "bg-surface-2")}>
                          <Check aria-hidden className="size-3 text-brand" strokeWidth={3} />
                          {clean(f).replace(
                            "15 months validity on both CCNA and Cybersecurity Associate certification exams vouchers",
                            "Exam vouchers valid 15 months"
                          )}
                        </span>
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-card border border-line bg-surface px-[22px] py-5 shadow-soft">
              <h3 className="mb-3 text-[14.5px] font-bold text-ink">Every {CATEGORY_LABELS[category]} plan includes</h3>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {included.map((f) => (
                  <div key={f} className="flex items-center gap-2.5 text-[13px] text-ink-2">
                    <span className="grid size-6 shrink-0 place-items-center rounded-[7px] bg-brand-soft text-brand">
                      <Check className="size-3.5" strokeWidth={3} />
                    </span>
                    {f}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Summary */}
          <aside className="overflow-hidden rounded-card border border-line bg-surface shadow-soft lg:sticky lg:top-[94px]" aria-label="Order summary">
            <div aria-hidden className="brand-stripe h-1" />
            <div className="px-6 py-[22px]">
              <h2 className="mb-3 text-[11px] font-bold uppercase tracking-[.8px] text-ink-3">Order summary</h2>
              <div className="mb-1.5 flex items-center gap-3 border-b border-line-2 pb-3.5">
                <span className="grid size-10 place-items-center rounded-full font-extrabold text-white" style={{ background: MEDALS[selected.tier].bg }}>
                  {MEDALS[selected.tier].letter}
                </span>
                <div>
                  <b className="block text-[17px] text-ink">{plan.name}</b>
                  <small className="text-xs text-ink-3">{CATEGORY_LABELS[category]} · {plan.duration}</small>
                </div>
              </div>

              {plan.installments.count > 1 && (
                <div className="my-2.5 rounded-[14px] border border-line-2 bg-surface-2 px-3.5 py-3">
                  <div className="mb-2 flex justify-between text-xs font-bold uppercase tracking-[.5px] text-ink-3">
                    <span>Payment schedule</span>
                    <span>{plan.installments.count} payments</span>
                  </div>
                  <ol>
                    {Array.from({ length: plan.installments.count }, (_, i) => (
                      <li key={i} className={cn("relative flex items-center gap-2.5 py-1.5 text-[13px]", i === 0 && "font-bold")}>
                        {i < plan.installments.count - 1 && <span aria-hidden className="absolute bottom-[-6px] left-1 top-[18px] w-0.5 bg-line" />}
                        <i aria-hidden className={cn("relative z-10 size-2.5 shrink-0 rounded-full", i === 0 ? "bg-accent-red shadow-[0_0_0_3px_rgba(200,30,30,.15)]" : "bg-[#cbd5e1]")} />
                        <span className="text-ink-2">{i === 0 ? "Today" : monthLabel(i * plan.installments.intervalMonths)}</span>
                        <b className="ml-auto font-semibold text-ink">
                          {formatNairaFromKobo(i === 0 ? plan.installments.firstPayment : plan.installments.subsequentPayment)}
                        </b>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              <dl className="text-[13.5px]">
                <div className="flex justify-between py-2">
                  <dt className="text-ink-2">{plan.installments.count > 1 ? "First instalment" : "Programme fee"}</dt>
                  <dd className="font-semibold text-ink">{formatNairaFromKobo(plan.installments.firstPayment)}</dd>
                </div>
                <div className="flex justify-between border-b border-line-2 py-2">
                  <dt className="text-ink-2">Processing fee</dt>
                  <dd className="font-semibold text-ink">{formatNairaFromKobo(PLATFORM_FEE_KOBO)}</dd>
                </div>
                <div className="flex items-baseline justify-between pt-3">
                  <dt className="font-semibold text-ink">Total today</dt>
                  <dd className="text-[26px] font-bold tracking-[-.6px] text-ink">{formatNairaFromKobo(totalToday)}</dd>
                </div>
              </dl>

              {error && (
                <div ref={errorRef} className="mt-3 scroll-mt-24">
                  <FormAlert>{error}</FormAlert>
                </div>
              )}

              <Button type="button" size="lg" className="mt-4 w-full" onClick={pay} loading={busy}>
                {!busy && <Lock />}
                {payLabel}
              </Button>
              <p className="mt-2 text-center text-xs text-ink-3">
                Receipt goes to <b className="text-ink-2">{userEmail}</b>
              </p>
              <div className="mt-3.5 flex flex-wrap justify-center gap-3.5 border-t border-dashed border-line pt-3.5 text-[11.5px] text-ink-3">
                <span className="inline-flex items-center gap-1"><ShieldCheck className="size-3.5" /> Secured by Paystack</span>
                <span className="inline-flex items-center gap-1"><CreditCard className="size-3.5" /> Card payment</span>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Mobile pay bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-line bg-surface pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-10px_24px_-18px_rgba(0,0,0,.35)] gutter-x [--gx:1rem] lg:hidden">
        <div className="min-w-0">
          <small className="block text-xs text-ink-3">Total today</small>
          <b className="text-lg text-ink">{formatNairaFromKobo(totalToday)}</b>
        </div>
        <Button type="button" className="ml-auto" onClick={pay} loading={busy}>
          {busy ? "Opening…" : "Pay now"}
        </Button>
      </div>
    </div>
  );
}
