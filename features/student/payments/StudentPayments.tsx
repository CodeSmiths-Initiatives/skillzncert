"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, CalendarClock, CheckCircle2, CreditCard, History, Lock, Receipt, Wallet } from "lucide-react";
import { EmptyState, LoadingBlock, PageHeader, Panel, SectionError, StatTile, StatusPill } from "@/components/dashboard/ui";
import { FormAlert } from "@/components/form/FormAlert";
import { Button } from "@/components/ui/button";
import { PLATFORM_FEE_KOBO } from "@/lib/payments/pricing";
import { dueLabel, naira, nairaFromKobo, shortDate } from "@/lib/student/format";
import { cn } from "@/lib/utils";
import { useStudentPayments } from "./useStudentPayments";

const PaystackBridge = dynamic(() => import("@/features/payment/PaystackBridge"), { ssr: false });

export function StudentPayments() {
  const api = useStudentPayments();
  const publicKey = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY ?? "";
  const { loading, error, payments, pendingDues, nextDue, planPayment, totalPaid, totalInstalments, instalmentsPaid } = api;

  return (
    <div>
      {publicKey && <PaystackBridge publicKey={publicKey} onReady={api.onPaystackReady} />}
      <PageHeader
        title="Payments"
        sub="Your plan, instalments and recent payments."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/payments/history">
              <History /> Payment history
            </Link>
          </Button>
        }
      />

      {loading ? (
        <Panel>
          <LoadingBlock label="Loading your payments…" />
        </Panel>
      ) : error ? (
        <Panel>
          <SectionError message={error} onRetry={api.reload} />
        </Panel>
      ) : payments.length === 0 ? (
        <Panel>
          <EmptyState
            icon={CreditCard}
            title="No payments yet"
            text="Choose a plan to complete your enrolment. You can pay once or in instalments."
            action={
              <Button asChild>
                <Link href="/payment">
                  Choose a plan <ArrowRight />
                </Link>
              </Button>
            }
          />
        </Panel>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
            <StatTile icon={Wallet} label="Total paid" value={naira(totalPaid)} hint="Includes processing fees" />
            <StatTile icon={Receipt} label="Plan" value={planPayment?.planName ?? "—"} hint={planPayment ? `Started ${shortDate(planPayment.paymentDate)}` : undefined} />
            <StatTile
              icon={CheckCircle2}
              label="Instalments paid"
              value={totalInstalments > 1 ? `${instalmentsPaid} of ${totalInstalments}` : "Paid in full"}
            />
            <StatTile
              icon={CalendarClock}
              tone={nextDue && dueLabel(nextDue.dueDate).tone === "bad" ? "red" : "brand"}
              label="Next payment"
              value={nextDue ? nairaFromKobo(Number(nextDue.dueAmount) + PLATFORM_FEE_KOBO) : "Nothing due"}
              hint={nextDue ? `${shortDate(nextDue.dueDate)} · ${dueLabel(nextDue.dueDate).text}` : "You're fully paid"}
            />
          </div>

          {totalInstalments > 1 && (
            <Panel title="Instalment progress">
              <div className="mb-2 flex justify-between text-sm">
                <span className="text-ink-2">
                  {instalmentsPaid} of {totalInstalments} paid
                </span>
                <span className="font-semibold text-ink">{Math.round((instalmentsPaid / totalInstalments) * 100)}%</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-line-2" role="progressbar" aria-valuemin={0} aria-valuemax={totalInstalments} aria-valuenow={instalmentsPaid}>
                <div className="h-full rounded-full bg-gradient-to-r from-[#3a8a92] to-brand" style={{ width: `${(instalmentsPaid / totalInstalments) * 100}%` }} />
              </div>
            </Panel>
          )}

          <Panel title="Upcoming instalments" bodyClassName="p-0">
            {api.payError && (
              <div className="p-4 pb-0">
                <FormAlert>{api.payError}</FormAlert>
              </div>
            )}
            {pendingDues.length === 0 ? (
              <EmptyState icon={CheckCircle2} title="Nothing due" text="You're fully paid. Thank you!" />
            ) : (
              <ul className="divide-y divide-line-2">
                {pendingDues.map((due, i) => {
                  const label = dueLabel(due.dueDate);
                  const first = i === 0;
                  return (
                    <li key={due.documentId} className="flex flex-wrap items-center gap-4 px-5 py-4">
                      <span className={cn("grid size-10 shrink-0 place-items-center rounded-full text-sm font-extrabold", first ? "bg-brand text-white" : "bg-line-2 text-ink-3")}>
                        {due.installmentNumber}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-ink">
                          Instalment {due.installmentNumber} of {due.totalInstallments}
                        </p>
                        <p className="text-sm text-ink-3">
                          {due.planName} · due {shortDate(due.dueDate)}
                        </p>
                      </div>
                      <StatusPill tone={label.tone === "ok" ? "neutral" : label.tone}>{label.text}</StatusPill>
                      <div className="text-right">
                        <p className="font-bold text-ink">{nairaFromKobo(Number(due.dueAmount) + PLATFORM_FEE_KOBO)}</p>
                        <p className="text-xs text-ink-3">incl. {nairaFromKobo(PLATFORM_FEE_KOBO)} fee</p>
                      </div>
                      {first ? (
                        <Button size="sm" onClick={() => api.payInstalment(due)} loading={api.payingId === due.documentId}>
                          {api.payingId !== due.documentId && <Lock />} Pay now
                        </Button>
                      ) : (
                        <span className="text-xs text-ink-3">Pay instalment {pendingDues[0].installmentNumber} first</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel
            title="Recent payments"
            action={
              <Link href="/dashboard/payments/history" className="text-sm font-semibold text-brand-ink hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center">
                View all
              </Link>
            }
            bodyClassName="p-0"
          >
            <ul className="divide-y divide-line-2">
              {payments.slice(0, 5).map((p) => (
                <li key={p.documentId} className="flex items-center gap-4 px-5 py-3.5">
                  <span className="grid size-9 place-items-center rounded-[11px] bg-brand-soft text-brand-ink">
                    <Receipt className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{p.planName ?? "Payment"}</p>
                    <p className="text-xs text-ink-3">
                      {shortDate(p.paymentDate)} · {p.reference ?? "No reference"}
                    </p>
                  </div>
                  <p className="font-bold text-ink">{naira(Number(p.amount))}</p>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}
    </div>
  );
}
