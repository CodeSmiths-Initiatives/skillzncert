"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, FileText, Printer, Receipt } from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { EmptyState, LoadingBlock, PageHeader, Panel, SectionError } from "@/components/dashboard/ui";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { site } from "@/lib/config/site";
import type { PaymentData } from "@/lib/services/payment.service";
import { naira, shortDate } from "@/lib/student/format";
import { printElement } from "@/lib/student/print";
import { cn } from "@/lib/utils";
import { useStudentPayments } from "../payments/useStudentPayments";

type Range = "all" | "year";

export function PaymentHistory({ name, email }: { name: string; email: string }) {
  const { payments, loading, error, reload } = useStudentPayments();
  const [range, setRange] = useState<Range>("all");
  const [receipt, setReceipt] = useState<PaymentData | null>(null);

  const year = new Date().getFullYear();
  const rows = payments.filter((p) => range === "all" || new Date(p.paymentDate).getFullYear() === year);
  const total = rows.reduce((s, p) => s + Number(p.amount || 0), 0);

  return (
    <div>
      <PageHeader
        title="Payment history"
        sub="Every payment on your account, with receipts and a printable statement."
        actions={
          rows.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => printElement("statement")}>
              <Printer /> Print statement
            </Button>
          )
        }
      />

      <Panel bodyClassName="p-0">
        {loading ? (
          <LoadingBlock label="Loading your payments…" />
        ) : error ? (
          <SectionError message={error} onRetry={reload} />
        ) : payments.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No transactions yet"
            text="Your payments will appear here after you pay for a plan."
            action={
              <Button asChild>
                <Link href="/payment">
                  Choose a plan <ArrowRight />
                </Link>
              </Button>
            }
          />
        ) : (
          <div id="statement">
            {/* Printed header */}
            <div className="hidden border-b border-line p-6 print:block">
              <BrandMark subtitle={site.partnerLine} document />
              <h2 className="mt-4 text-xl font-bold">Statement of payments</h2>
              <p className="text-sm">
                {name} · {email} · {range === "all" ? "All time" : String(year)} · printed {shortDate(new Date().toISOString())}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-b border-line-2 px-5 py-3.5 print:hidden">
              <div role="tablist" aria-label="Period" className="flex gap-1 rounded-[11px] bg-line-2 p-1">
                {(
                  [
                    ["all", "All time"],
                    ["year", "This year"],
                  ] as [Range, string][]
                ).map(([k, label]) => (
                  <button
                    key={k}
                    role="tab"
                    aria-selected={range === k}
                    onClick={() => setRange(k)}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-sm font-semibold transition pointer-coarse:min-h-11",
                      range === k ? "bg-surface text-brand-ink shadow-sm" : "text-ink-2 hover:text-ink"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="ml-auto text-sm text-ink-2">
                {rows.length} payment{rows.length === 1 ? "" : "s"} · <b className="text-ink">{naira(total)}</b>
              </span>
            </div>

            {rows.length === 0 ? (
              <EmptyState icon={FileText} title="No payments this year" text="Switch to All time to see earlier payments." />
            ) : (
              <>
              {/* Phones: stacked rows (design .ph-row), amount always visible. Not printed. */}
              <ul className="divide-y divide-line-2 sm:hidden print:hidden">
                {rows.map((p) => (
                  <li key={p.documentId} className="flex flex-wrap items-center gap-x-3.5 gap-y-2 px-4 py-3.5">
                    <span aria-hidden className="grid size-[38px] shrink-0 place-items-center rounded-[11px] bg-brand-soft text-brand-ink">
                      <CheckCircle2 className="size-[18px]" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <b className="block text-sm text-ink">{p.planName ?? "Payment"}</b>
                      <small className="block text-[12.5px] text-ink-3">{shortDate(p.paymentDate)}</small>
                      {p.reference && (
                        <span className="mt-1 inline-block max-w-full rounded-md bg-line-2 px-[7px] py-0.5 font-mono text-[11.5px] text-ink-2 [overflow-wrap:anywhere]">
                          {p.reference}
                        </span>
                      )}
                    </div>
                    <b className="shrink-0 self-start whitespace-nowrap text-[15px] text-ink">{naira(Number(p.amount))}</b>
                    <Button variant="outline" size="sm" className="ml-[52px]" onClick={() => setReceipt(p)}>
                      <Receipt /> Receipt
                    </Button>
                  </li>
                ))}
                <li className="flex items-center justify-between px-4 py-3.5 font-bold text-ink">
                  <span>Total</span>
                  <span>{naira(total)}</span>
                </li>
              </ul>

              {/* 640px and up, and always when printing (statement unchanged) */}
              <div className="relative hidden overflow-x-auto sm:block print:block">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b border-line-2 text-left text-xs font-bold uppercase tracking-[.5px] text-ink-3">
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Description</th>
                      <th className="px-5 py-3">Reference</th>
                      <th className="px-5 py-3 text-right">Amount</th>
                      <th className="px-5 py-3 print:hidden">
                        <span className="sr-only">Receipt</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-2">
                    {rows.map((p) => (
                      <tr key={p.documentId}>
                        <td className="whitespace-nowrap px-5 py-3 text-ink-2">{shortDate(p.paymentDate)}</td>
                        <td className="px-5 py-3 font-semibold text-ink">{p.planName ?? "Payment"}</td>
                        <td className="px-5 py-3 font-mono text-xs text-ink-2">{p.reference ?? "—"}</td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-bold text-ink">{naira(Number(p.amount))}</td>
                        <td className="px-5 py-3 text-right print:hidden">
                          <Button variant="ghost" size="sm" onClick={() => setReceipt(p)}>
                            <Receipt /> Receipt
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-line font-bold text-ink">
                      <td className="px-5 py-3" colSpan={3}>
                        Total
                      </td>
                      <td className="px-5 py-3 text-right">{naira(total)}</td>
                      <td className="print:hidden" />
                    </tr>
                  </tfoot>
                </table>
              </div>
              </>
            )}
          </div>
        )}
      </Panel>

      <Modal isOpen={!!receipt} onClose={() => setReceipt(null)} title="Receipt" size="sm">
        {receipt && (
          <div className="pb-2">
            <div id="receipt" className="rounded-xl border border-line p-5">
              <BrandMark subtitle={site.partnerLine} document />
              <h3 className="mt-4 text-lg font-bold text-ink">Payment receipt</h3>
              <dl className="mt-3 text-sm">
                {(
                  [
                    ["Received from", `${name} (${email})`],
                    ["Description", receipt.planName ?? "Payment"],
                    ["Amount", `${naira(Number(receipt.amount))} (incl. processing fee)`],
                    ["Date", shortDate(receipt.paymentDate)],
                    ["Method", receipt.paymentMode],
                    ["Reference", receipt.reference ?? "—"],
                  ] as [string, string][]
                ).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-line-2 py-2 last:border-0">
                    <dt className="shrink-0 text-ink-3">{k}</dt>
                    <dd className="min-w-0 text-right font-semibold text-ink [overflow-wrap:anywhere]">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-xs text-ink-3">
                {site.name} · {site.address.line} · {site.phone} · {site.email}
              </p>
            </div>
            <Button className="mt-4 w-full" onClick={() => printElement("receipt")}>
              <Printer /> Print receipt
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
