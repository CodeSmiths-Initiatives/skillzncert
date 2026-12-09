"use client";

import { Download, Printer, Receipt } from "lucide-react";
import { useState } from "react";
import { BrandMark } from "@/components/brand/BrandMark";
import { EmptyState, LoadingBlock, PageHeader, Panel, SectionError } from "@/components/dashboard/ui";
import { FilterBar, FilterSelect, Pagination, SearchField, Table } from "@/components/dashboard/table";
import { Button } from "@/components/ui/button";
import { downloadCsv } from "@/lib/csv";
import { site } from "@/lib/config/site";
import type { PaymentData } from "@/lib/services/payment.service";
import { naira, shortDate } from "@/lib/student/format";
import { printElement } from "@/lib/student/print";
import { PaymentDocument, type PaymentDocumentData } from "../PaymentDocument";
import { usePaymentHistory } from "./usePaymentHistory";

const PLANS = [
  ["", "All plans"],
  ["gold", "Gold (Online / Post Secondary)"],
  ["silver", "Silver (Online / Post Secondary)"],
  ["bronze", "Bronze (Online / Post Secondary)"],
  ["gold-siwes", "Gold (IT & SIWES)"],
  ["silver-siwes", "Silver (IT & SIWES)"],
  ["bronze-siwes", "Bronze (IT & SIWES)"],
];

const student = (p: PaymentData) => (p.enrollment ? `${p.enrollment.firstName} ${p.enrollment.lastName}` : p.emailAddress);

export function AdminPaymentHistory() {
  const h = usePaymentHistory();
  const [doc, setDoc] = useState<PaymentDocumentData | null>(null);
  const rows = h.data?.data ?? [];

  const exportCsv = () =>
    downloadCsv(`payments-page-${h.page}-${new Date().toISOString().slice(0, 10)}.csv`, [
      ["Date", "Student", "Email", "Plan", "Reference", "Method", "Amount (NGN)"],
      ...rows.map((p) => [shortDate(p.paymentDate), student(p), p.emailAddress, p.planName ?? "", p.reference ?? "", p.paymentMode, Number(p.amount)]),
    ]);

  return (
    <div>
      <PageHeader
        title="Payment history"
        sub="Every transaction, newest first."
        actions={
          rows.length > 0 && (
            <>
              <Button variant="outline" size="sm" onClick={exportCsv}><Download /> Export page (CSV)</Button>
              <Button variant="outline" size="sm" onClick={() => printElement("admin-statement")}><Printer /> Print page</Button>
            </>
          )
        }
      />
      <Panel bodyClassName="p-0">
        <FilterBar>
          <SearchField label="Search transactions" placeholder="Search student, email, reference…" value={h.filters.search} onChange={(v) => h.setFilters({ search: v })} />
          <FilterSelect label="Plan" value={h.filters.planId} onChange={(v) => h.setFilters({ planId: v })}>
            {PLANS.map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </FilterSelect>
          <label className="flex items-center gap-1.5 text-xs text-ink-3">From
            <input type="date" value={h.filters.from} onChange={(e) => h.setFilters({ from: e.target.value })} className="h-10 rounded-[11px] border border-line bg-surface px-2 text-sm text-ink pointer-coarse:h-11 pointer-coarse:text-base" />
          </label>
          <label className="flex items-center gap-1.5 text-xs text-ink-3">To
            <input type="date" value={h.filters.to} onChange={(e) => h.setFilters({ to: e.target.value })} className="h-10 rounded-[11px] border border-line bg-surface px-2 text-sm text-ink pointer-coarse:h-11 pointer-coarse:text-base" />
          </label>
        </FilterBar>
        {h.loading && !h.data ? (
          <LoadingBlock label="Loading transactions…" />
        ) : h.error ? (
          <SectionError message={h.error} onRetry={h.reload} />
        ) : rows.length === 0 ? (
          <EmptyState icon={Receipt} title="No transactions found" text="Try a different search, plan or date range." />
        ) : (
          <div id="admin-statement" className={h.loading ? "opacity-60" : undefined}>
            <div className="hidden p-5 print:block">
              <BrandMark subtitle={site.partnerLine} document />
              <h2 className="mt-3 text-lg font-bold">Payment transactions · page {h.page}</h2>
            </div>
            <Table head={["Date", "Student", "Plan", "Reference", "Method", "Amount", <span key="a" className="sr-only">Receipt</span>]} minWidth={860}>
              {rows.map((p) => (
                <tr key={p.documentId} className="hover:bg-hover">
                  <td className="whitespace-nowrap px-5 py-3 text-ink-2">{shortDate(p.paymentDate)}</td>
                  <td className="px-5 py-3"><b className="block text-ink">{student(p)}</b><span className="text-xs text-ink-3">{p.emailAddress}</span></td>
                  <td className="px-5 py-3 text-ink-2">{p.planName ?? "—"}</td>
                  <td className="max-w-[170px] truncate px-5 py-3 font-mono text-xs text-ink-2">{p.reference ?? "—"}</td>
                  <td className="px-5 py-3 text-ink-2">{p.paymentMode}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-right font-bold text-ink">{naira(Number(p.amount))}</td>
                  <td className="px-5 py-3 text-right print:hidden">
                    <Button variant="ghost" size="sm" onClick={() => setDoc({ key: p.documentId, kind: "receipt", studentName: student(p), studentEmail: p.emailAddress, planName: p.planName ?? "", amount: Number(p.amount), status: "Completed", paymentDate: p.paymentDate, reference: p.reference })}>
                      <Receipt /> Receipt
                    </Button>
                  </td>
                </tr>
              ))}
            </Table>
            <div className="print:hidden">
              <Pagination page={h.data!.pagination.page} pageCount={h.data!.pagination.pageCount} total={h.data!.pagination.total} onPage={h.setPage} label="transactions" />
            </div>
          </div>
        )}
      </Panel>
      <PaymentDocument doc={doc} onClose={() => setDoc(null)} />
    </div>
  );
}
