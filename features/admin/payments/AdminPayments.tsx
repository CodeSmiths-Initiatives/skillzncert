"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, FileText, Plus, Receipt, RefreshCw, RotateCcw, Wallet } from "lucide-react";
import { EmptyState, LoadingBlock, PageHeader, Panel, SectionError, StatTile, StatusPill } from "@/components/dashboard/ui";
import { FilterBar, FilterSelect, Pagination, SearchField, Table } from "@/components/dashboard/table";
import { Button } from "@/components/ui/button";
import { naira, nairaFromKobo, shortDate } from "@/lib/student/format";
import { FormAlert } from "@/components/form/FormAlert";
import { MANUAL_PAYMENTS_UNAVAILABLE, type ManualPaymentReceipt } from "@/lib/payments/manual-payment";
import { PaymentDocument, type PaymentDocumentData } from "../PaymentDocument";
import { ADMIN_TOOLS_ENABLED } from "@/lib/config/features";
import { RecordPayment } from "./RecordPayment";
import { useAdminPayments, type AdminPaymentRecord, type PaymentStatus } from "./useAdminPayments";

const STATUS: Record<PaymentStatus, { label: string; tone: "ok" | "warn" | "bad" | "neutral" }> = {
  completed: { label: "Completed", tone: "ok" },
  pending: { label: "Pending", tone: "warn" },
  overdue: { label: "Overdue", tone: "bad" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export function AdminPayments({ manualPaymentsReady }: { manualPaymentsReady: boolean }) {
  const a = useAdminPayments();
  const [doc, setDoc] = useState<PaymentDocumentData | null>(null);
  const [recording, setRecording] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  const onRecorded = (r: ManualPaymentReceipt) => {
    setRecording(false);
    setSaved(`${nairaFromKobo(r.totalKobo)} ${r.method.toLowerCase()} payment recorded for ${r.studentName} (${r.reference}).`);
    a.refresh();
    setDoc({
      key: r.paymentDocumentId,
      kind: "receipt",
      studentName: r.studentName,
      studentEmail: r.studentEmail,
      planName: `${r.planName} · ${r.label}`,
      amount: r.totalKobo / 100,
      status: "Completed",
      paymentDate: r.paidAt,
      reference: r.reference,
      method: r.method,
    });
  };

  const open = (r: AdminPaymentRecord, kind: "invoice" | "receipt") =>
    setDoc({
      key: r.key,
      kind,
      studentName: r.studentName,
      studentEmail: r.studentEmail,
      planName: r.planName,
      amount: r.amount,
      status: STATUS[r.status].label,
      paymentDate: r.paymentDate,
      dueDate: r.dueDate,
      reference: r.reference,
      method: r.payment?.paymentMode || undefined,
    });

  return (
    <div>
      <PageHeader
        title="Payments"
        sub="Completed payments and open instalments."
        actions={
          <>
            {ADMIN_TOOLS_ENABLED && (
              <Button size="sm" onClick={() => { setSaved(null); if (manualPaymentsReady) setRecording(true); else setUnavailable(true); }}>
                <Plus /> Record payment
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={a.refresh} loading={a.refreshing}>
              {!a.refreshing && <RefreshCw />} Refresh
            </Button>
          </>
        }
      />

      {unavailable && (
        <div className="mb-4">
          <FormAlert>{MANUAL_PAYMENTS_UNAVAILABLE}</FormAlert>
        </div>
      )}

      {saved && (
        <div className="mb-4">
          <FormAlert tone="success">{saved}</FormAlert>
        </div>
      )}

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile icon={Wallet} label="Revenue received" value={naira(a.analytics.completedRevenue)} hint={`${a.analytics.completedCount} payments`} />
        <StatTile icon={CheckCircle2} label="Completed" value={a.analytics.completedCount} />
        <StatTile icon={Clock} tone="warn" label="Pending instalments" value={naira(a.analytics.pendingAmount)} hint={`${a.analytics.pendingCount} open`} />
        <StatTile icon={AlertTriangle} tone="red" label="Overdue" value={naira(a.analytics.overdueAmount)} hint={`${a.analytics.overdueCount} overdue`} />
      </div>

      <Panel bodyClassName="p-0">
        <FilterBar>
          <SearchField label="Search payments" placeholder="Search student, email, plan, reference…" value={a.filters.search} onChange={(v) => a.setFilters({ search: v })} />
          <FilterSelect label="Status" value={a.filters.status} onChange={(v) => a.setFilters({ status: v as typeof a.filters.status })}>
            <option value="all">All statuses</option>
            <option value="completed">Completed</option>
            <option value="pending">Pending</option>
            <option value="overdue">Overdue</option>
            <option value="cancelled">Cancelled</option>
          </FilterSelect>
          <FilterSelect label="Plan" value={a.filters.plan} onChange={(v) => a.setFilters({ plan: v })}>
            <option value="all">All plans</option>
            {a.planOptions.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </FilterSelect>
          <label className="flex items-center gap-1.5 text-xs text-ink-3">
            From
            <input type="date" value={a.filters.dateFrom} onChange={(e) => a.setFilters({ dateFrom: e.target.value })} className="h-10 rounded-[11px] border border-line bg-surface px-2 text-sm text-ink pointer-coarse:h-11 pointer-coarse:text-base" />
          </label>
          <label className="flex items-center gap-1.5 text-xs text-ink-3">
            To
            <input type="date" value={a.filters.dateTo} onChange={(e) => a.setFilters({ dateTo: e.target.value })} className="h-10 rounded-[11px] border border-line bg-surface px-2 text-sm text-ink pointer-coarse:h-11 pointer-coarse:text-base" />
          </label>
          <Button variant="ghost" size="sm" onClick={a.resetFilters}>
            <RotateCcw /> Reset
          </Button>
        </FilterBar>

        {a.loading ? (
          <LoadingBlock label="Loading payments…" />
        ) : a.error ? (
          <SectionError message={a.error} onRetry={a.refresh} />
        ) : a.records.length === 0 ? (
          <EmptyState icon={Wallet} title="No payments yet" text="Payments and instalments will appear here once students pay." />
        ) : a.filtered.length === 0 ? (
          <EmptyState icon={FileText} title="No matching payments" text="Try a different search or reset the filters." />
        ) : (
          <>
            <Table head={["Student", "Plan", "Amount", "Status", "Reference", "Paid on", "Due date", <span key="a" className="sr-only">Actions</span>]} minWidth={940}>
              {a.rows.map((r) => (
                <tr key={r.key} className="hover:bg-hover">
                  <td className="px-5 py-3">
                    <b className="block text-ink">{r.studentName}</b>
                    <span className="text-xs text-ink-3">{r.studentEmail}</span>
                  </td>
                  <td className="px-5 py-3 text-ink-2">{r.planName || "—"}</td>
                  <td className="whitespace-nowrap px-5 py-3 font-bold text-ink">{naira(r.amount)}</td>
                  <td className="px-5 py-3"><StatusPill tone={STATUS[r.status].tone}>{STATUS[r.status].label}</StatusPill></td>
                  <td className="max-w-[160px] truncate px-5 py-3 font-mono text-xs text-ink-2">{r.reference || "—"}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-ink-2">{shortDate(r.paymentDate)}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-ink-2">{shortDate(r.dueDate)}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-right">
                    {r.status === "completed" ? (
                      <Button variant="ghost" size="sm" onClick={() => open(r, "receipt")}><Receipt /> Receipt</Button>
                    ) : (
                      <Button variant="ghost" size="sm" onClick={() => open(r, "invoice")}><FileText /> Invoice</Button>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
            <Pagination page={a.page} pageCount={a.pageCount} total={a.filtered.length} onPage={a.setPage} label="records" />
          </>
        )}
      </Panel>

      {ADMIN_TOOLS_ENABLED && <RecordPayment open={recording} onClose={() => setRecording(false)} onSaved={onRecorded} />}
      <PaymentDocument doc={doc} onClose={() => setDoc(null)} />
    </div>
  );
}
