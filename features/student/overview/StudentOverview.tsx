"use client";

import Link from "next/link";
import { ArrowRight, CalendarClock, CalendarDays, ClipboardList, CreditCard, Receipt, Users, Wallet } from "lucide-react";
import { EmptyState, LoadingBlock, Panel, SectionError, StatTile, StatusPill } from "@/components/dashboard/ui";
import { Button } from "@/components/ui/button";
import { PLATFORM_FEE_KOBO } from "@/lib/payments/pricing";
import { dueLabel, naira, nairaFromKobo, shortDate } from "@/lib/student/format";
import { useStudentPayments } from "../payments/useStudentPayments";
import { Timetable } from "../schedule/Timetable";
import { useEnrollment } from "../useStudentBasics";
import { useClassWeek } from "../schedule/useClassWeek";
import { NEW_FEATURES_ENABLED } from "@/lib/config/features";
import { SemesterCard } from "./SemesterCard";
import { BATCH_LABELS } from "@/lib/types/schedule.types";

export function StudentOverview({ username }: { username: string }) {
  const { enrollment, state, reload } = useEnrollment();
  const pay = useStudentPayments();
  // Same logic as Class schedule (personal schedule where it applies, the chosen batch otherwise)
  const classes = useClassWeek();
  const tState = classes.state;

  if (state === "loading") {
    return (
      <Panel>
        <LoadingBlock label="Loading your dashboard…" />
      </Panel>
    );
  }
  if (state === "error") {
    return (
      <Panel>
        <SectionError message="We couldn't load your dashboard. Check your connection and try again." onRetry={reload} />
      </Panel>
    );
  }

  const name = enrollment?.firstName || username;
  const status = !enrollment
    ? { tone: "neutral" as const, text: "No application yet" }
    : enrollment.isPaymentDone
      ? { tone: "ok" as const, text: "Enrolled" }
      : { tone: "warn" as const, text: "Awaiting payment" };

  return (
    <div className="flex flex-col gap-5">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[20px] border border-line bg-surface p-6 shadow-soft sm:p-7">
        <div aria-hidden className="brand-stripe absolute inset-x-0 top-0 h-1" />
        <div className="flex flex-wrap items-center gap-4">
          <div className="min-w-0 flex-1">
            <StatusPill tone={status.tone}>{status.text}</StatusPill>
            <h1 className="mt-2 text-[26px] font-bold tracking-[-.6px] text-ink">Hi {name}</h1>
            <p className="mt-1 text-ink-2">
              {!enrollment
                ? "Start your application to join the next CCNA & CyberOps track."
                : enrollment.isPaymentDone
                  ? `${pay.planPayment?.planName ?? "Your plan"}${enrollment.batchName ? ` · ${enrollment.batchName}` : ""}`
                  : "Your application is in. Choose a plan to complete your enrolment."}
            </p>
          </div>
          {!enrollment ? (
            <Button asChild>
              <Link href="/onboarding">
                Start application <ArrowRight />
              </Link>
            </Button>
          ) : !enrollment.isPaymentDone ? (
            <Button asChild>
              <Link href="/payment">
                Choose a plan <ArrowRight />
              </Link>
            </Button>
          ) : null}
        </div>
      </section>

      {enrollment && (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
          <StatTile icon={Wallet} label="Total paid" value={pay.loading ? "…" : naira(pay.totalPaid)} />
          <StatTile
            icon={CalendarClock}
            tone={pay.nextDue && dueLabel(pay.nextDue.dueDate).tone === "bad" ? "red" : "brand"}
            label="Next payment"
            value={pay.loading ? "…" : pay.nextDue ? nairaFromKobo(Number(pay.nextDue.dueAmount) + PLATFORM_FEE_KOBO) : "Nothing due"}
            hint={pay.nextDue ? dueLabel(pay.nextDue.dueDate).text : undefined}
          />
          <StatTile icon={Users} label="Batch" value={enrollment.batchName ?? "Not assigned yet"} />
          <StatTile icon={ClipboardList} label="Instalments" value={pay.loading ? "…" : pay.totalInstalments > 1 ? `${pay.instalmentsPaid} of ${pay.totalInstalments}` : pay.planPayment ? "Paid in full" : "—"} />
        </div>
      )}

      {NEW_FEATURES_ENABLED && enrollment && <SemesterCard />}

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel
          title={
            <span className="flex flex-wrap items-center gap-2">
              This week&apos;s classes
              {classes.personalThisWeek ? (
                <StatusPill tone="info">Personal schedule</StatusPill>
              ) : (
                <span className="text-xs font-semibold text-ink-3">{BATCH_LABELS[classes.timeBatch]}</span>
              )}
            </span>
          }
          action={
            <Link href="/dashboard/schedule" className="text-sm font-semibold text-brand-ink hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center">
              Full schedule
            </Link>
          }
          bodyClassName="p-0"
        >
          {tState === "loading" ? (
            <LoadingBlock />
          ) : tState === "error" ? (
            <SectionError message="We couldn't load the timetable." />
          ) : classes.week.schedule ? (
            <Timetable schedule={classes.week.schedule} modes={classes.week.modes} compact />
          ) : (
            <EmptyState icon={CalendarDays} title="Timetable not published yet" text="Your class times will appear here." />
          )}
        </Panel>

        <Panel
          title="Recent payments"
          action={
            <Link href="/dashboard/payments" className="text-sm font-semibold text-brand-ink hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center">
              Payments
            </Link>
          }
          bodyClassName="p-0"
        >
          {pay.loading ? (
            <LoadingBlock />
          ) : pay.error ? (
            <SectionError message={pay.error} onRetry={pay.reload} />
          ) : pay.payments.length === 0 ? (
            <EmptyState icon={CreditCard} title="No payments yet" text="Your payments will appear here." />
          ) : (
            <ul className="divide-y divide-line-2">
              {pay.payments.slice(0, 4).map((p) => (
                <li key={p.documentId} className="flex items-center gap-3 px-5 py-3">
                  <Receipt className="size-4 text-brand-ink" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{p.planName ?? "Payment"}</span>
                  <span className="text-xs text-ink-3">{shortDate(p.paymentDate)}</span>
                  <span className="text-sm font-bold text-ink">{naira(Number(p.amount))}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
