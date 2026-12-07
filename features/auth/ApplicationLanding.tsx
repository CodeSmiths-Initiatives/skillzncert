"use client";

import { useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Clock, CreditCard, FileUp, GraduationCap, LogOut, ShieldCheck, UserRound, Users } from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { Button } from "@/components/ui/button";
import { PendingPaymentNotice } from "@/features/payment/PendingPaymentNotice";
import { logoutFromClient } from "@/lib/auth/client-logout";
import { withPlanIntent, type PlanIntent } from "@/lib/plan-intent";
import { cn } from "@/lib/utils";

/* ---------- Types ---------- */

type EnrollmentStatus = {
  exists: boolean;
  isPaymentDone: boolean;
};

type Props = {
  userName: string;
  enrollmentStatus: EnrollmentStatus;
  /** Plan picked on the landing page, passed on to onboarding/payment. */
  planIntent?: PlanIntent;
  /** A checkout from this device hasn't been confirmed yet. */
  hasPendingPayment?: boolean;
};

const STEPS = [
  { title: "Personal information", sub: "Category, contact details and address", icon: UserRound },
  { title: "Education details", sub: "Academic background, NetAcad and free data line", icon: GraduationCap },
  { title: "Document upload", sub: "Passport photograph and school ID", icon: FileUp },
  { title: "Payment & review", sub: "Check your details and choose a plan", icon: CreditCard },
];

/** Application status hub (student portal design, s-landing). */
export default function ApplicationLanding({ userName, enrollmentStatus, planIntent = {}, hasPendingPayment }: Props) {
  const router = useRouter();
  const [loggingOut, startLogout] = useTransition();

  /* Same routing logic as before: no enrollment → onboarding, unpaid → payment, paid → dashboard */
  const hasEnrollment = enrollmentStatus.exists;
  const paymentDone = enrollmentStatus.isPaymentDone;
  const showPayment = hasEnrollment && !paymentDone;
  const showDashboard = hasEnrollment && paymentDone;

  // Steps 1–3 are done once the application is submitted; step 4 once payment is confirmed
  const done = [hasEnrollment, hasEnrollment, hasEnrollment, showDashboard];
  const completed = done.filter(Boolean).length;
  const pct = Math.round((completed / STEPS.length) * 100);
  const nextIndex = done.findIndex((d) => !d);

  const cta = {
    label: showPayment ? "Choose a plan & pay" : showDashboard ? "Go to my dashboard" : "Start application",
    path: showPayment ? withPlanIntent("/payment", planIntent) : showDashboard ? "/dashboard" : withPlanIntent("/onboarding", planIntent),
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Top bar */}
      <header className="sticky top-0 z-30 flex h-[70px] items-center gap-4 border-b border-line bg-glass backdrop-blur-md gutter-x [--gx:1rem] sm:[--gx:2rem]">
        <BrandMark subtitle="Student Portal" />
        <Button
          variant="outline"
          size="sm"
          className="ml-auto"
          loading={loggingOut}
          onClick={() =>
            startLogout(async () => {
              await logoutFromClient();
              router.push("/login");
              router.refresh();
            })
          }
        >
          {!loggingOut && <LogOut />} Log out
        </Button>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-[radial-gradient(120%_140%_at_0%_0%,#0f3d42_0%,#0b2e32_55%,#092427_100%)] pb-[120px] pt-[46px] text-white gutter-x [--gx:1.5rem] max-sm:pb-[110px] max-sm:pt-8 max-sm:[--gx:18px]">
        <div aria-hidden className="absolute inset-y-0 right-0 hidden w-[52%] md:block">
          <Image src="/static/images/hero-photo.jpg" alt="" fill priority sizes="52vw" className="object-cover object-[55%_22%]" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,#0b2e32_0%,rgba(11,46,50,.55)_25%,rgba(11,46,50,.12)_55%,rgba(11,46,50,0)_75%)]" />
        </div>
        <div aria-hidden className="brand-stripe absolute inset-x-0 bottom-0 h-1" />
        <div className="relative mx-auto max-w-[1132px]">
          <span className="inline-flex items-center gap-[7px] rounded-full border border-white/25 bg-white/15 px-3 py-1.5 text-xs font-bold backdrop-blur-md">
            <span aria-hidden className={cn("size-[7px] rounded-full", showPayment ? "bg-[#ff6b6b]" : "bg-[#5ec4c9]")} />
            {showDashboard ? "Enrolled" : showPayment ? "Payment pending" : "Application portal"}
          </span>
          <h1 className="mb-2 mt-3.5 text-[clamp(28px,3.4vw,42px)] font-bold tracking-[-1px]">
            Welcome, <span className="text-[#9fd6db]">{userName}</span>
          </h1>
          <p className="max-w-[560px] text-[15.5px] opacity-90">
            {showDashboard
              ? "Your enrolment is complete. Head to your dashboard for classes and payments."
              : showPayment
                ? "Your application is in. Choose a plan and pay to secure your place."
                : "Review your application progress and continue where you left off."}
          </p>
          <div className="mt-[22px] max-w-[420px] rounded-[14px] border border-white/20 bg-white/10 px-4 py-3.5 backdrop-blur-md">
            <div className="mb-2 flex justify-between text-[13px]">
              <span>
                {completed} of {STEPS.length} steps completed
              </span>
              <b>{pct}%</b>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-label="Application progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
              <i className="block h-full rounded-full bg-gradient-to-r from-[#5ec4c9] to-brand transition-[width] duration-700" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>
      </section>

      {/* Card */}
      <main className="relative mx-auto -mt-24 max-w-[1180px] pb-[max(3rem,calc(env(safe-area-inset-bottom)+1.5rem))] gutter-x [--gx:1rem] sm:[--gx:1.5rem]">
        <div className="overflow-hidden rounded-card border border-line bg-surface shadow-soft">
          <div aria-hidden className="brand-stripe h-1" />
          {hasPendingPayment && <PendingPaymentNotice className="mx-5 mt-5 sm:mx-8" />}
          <div className="grid min-[1080px]:grid-cols-[1fr_340px]">
            {/* Steps */}
            <section className="px-6 py-7 sm:px-8" aria-labelledby="steps-title">
              <h2 id="steps-title" className="text-xl font-bold tracking-[-.4px] text-ink">
                Application steps
              </h2>
              <p className="mb-5 mt-1 text-[13px] text-ink-3">Complete each step in order. Your progress is saved as you go.</p>
              <ol className="flex flex-col gap-3">
                {STEPS.map((s, i) => {
                  const isDone = done[i];
                  const isNext = i === nextIndex;
                  const Icon = s.icon;
                  return (
                    <li
                      key={s.title}
                      className={cn(
                        "flex items-center gap-4 rounded-2xl border px-4 py-3.5 max-sm:flex-wrap max-sm:gap-y-2",
                        isDone ? "border-line bg-surface" : isNext ? "border-brand bg-brand-soft shadow-[0_0_0_4px_rgba(26,92,99,.08)]" : "border-line bg-surface-2"
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-10 shrink-0 place-items-center rounded-full",
                          isDone ? "bg-brand text-white" : isNext ? "border-2 border-brand bg-surface text-brand" : "bg-line-2 text-ink-3"
                        )}
                      >
                        {isDone ? <Check className="size-5" strokeWidth={3} aria-hidden /> : <Icon className="size-[18px]" aria-hidden />}
                      </span>
                      <div className="min-w-0 flex-1 max-sm:basis-[calc(100%-56px)]">
                        <p className="text-xs font-bold uppercase tracking-[.5px] text-ink-3">{i === STEPS.length - 1 ? "Final step" : `Step ${i + 1}`}</p>
                        <p className="font-semibold text-ink">{s.title}</p>
                        <p className="text-[13px] text-ink-3">{s.sub}</p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2.5 py-1 text-xs font-bold max-sm:ml-14",
                          isDone ? "bg-brand-soft text-brand-ink" : isNext ? "bg-accent-red-soft text-accent-red" : "bg-line-2 text-ink-3"
                        )}
                      >
                        {isDone ? "Done" : isNext ? "Up next" : "Pending"}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </section>

            {/* Side */}
            <aside
              className="flex flex-col gap-4 bg-surface-2 px-7 py-7 max-[1079px]:order-first max-[1079px]:grid max-[1079px]:grid-cols-[auto_1fr] max-[1079px]:items-center max-[1079px]:gap-x-5 max-[1079px]:gap-y-3.5 max-[1079px]:border-b max-[1079px]:border-line max-sm:px-5 max-sm:py-5 min-[1080px]:border-l min-[1080px]:border-line"
              aria-label="Next step"
            >
              <div
                className="relative mx-auto grid size-[150px] place-items-center rounded-full max-[1079px]:mx-0 max-[1079px]:size-[110px]"
                style={{ background: `conic-gradient(var(--brand) ${pct * 3.6}deg, var(--line-2) 0deg)` }}
                aria-hidden
              >
                <div className="absolute inset-3 rounded-full bg-surface-2" />
                <div className="relative text-center">
                  <b className="block text-3xl leading-none text-ink max-[1079px]:text-2xl">{pct}%</b>
                  <small className="text-xs text-ink-3">complete</small>
                </div>
              </div>
              <div className="text-center max-[1079px]:text-left">
                <small className="block text-[11px] font-bold uppercase tracking-[.8px] text-ink-3">{nextIndex === -1 ? "All done" : "Next step"}</small>
                <b className="text-[15px] text-ink">{nextIndex === -1 ? "You're enrolled" : STEPS[nextIndex].title}</b>
              </div>
              <Button asChild size="lg" className="w-full max-[1079px]:col-span-2">
                <Link href={cta.path} replace>
                  {cta.label} <ArrowRight />
                </Link>
              </Button>
              {!showDashboard && (
                <div className="flex items-center justify-center gap-2.5 rounded-xl border border-dashed border-[#b8d3d5] bg-surface px-4 py-3 text-[13px] text-ink-2 max-[1079px]:col-span-2">
                  <Clock className="size-4" aria-hidden />
                  <span>
                    Estimated time: <b className="text-ink">5–7 minutes</b>
                  </span>
                </div>
              )}
              <ul className="flex flex-col gap-2.5 text-[13px] text-ink-2 max-[1079px]:col-span-2">
                <li className="flex items-center gap-3">
                  <span className="grid size-[30px] place-items-center rounded-[9px] bg-brand-soft text-brand-ink"><ShieldCheck className="size-4" aria-hidden /></span>
                  Secure and confidential
                </li>
                <li className="flex items-center gap-3">
                  <span className="grid size-[30px] place-items-center rounded-[9px] bg-brand-soft text-brand-ink"><Check className="size-4" aria-hidden /></span>
                  Reviewed by certified professionals
                </li>
                <li className="flex items-center gap-3">
                  <span className="grid size-[30px] place-items-center rounded-[9px] bg-accent-red-soft text-accent-red"><Users className="size-4" aria-hidden /></span>
                  Limited seats for the next batch
                </li>
              </ul>
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
}
