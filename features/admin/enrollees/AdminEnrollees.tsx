"use client";

import { useState } from "react";
import { Download, Eye, Layers, Printer, RefreshCw, RotateCcw, UserCheck, Users, UserX } from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { EmptyState, LoadingBlock, PageHeader, Panel, SectionError, StatTile, StatusPill } from "@/components/dashboard/ui";
import { FilterBar, FilterSelect, Pagination, SearchField, Table } from "@/components/dashboard/table";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatPhone } from "@/lib/application/phone";
import { downloadCsv } from "@/lib/csv";
import { site } from "@/lib/config/site";
import type { EnrolleeData } from "@/lib/services/enrollment.service";
import { shortDate, studentNumber } from "@/lib/student/format";
import { printElement } from "@/lib/student/print";
import { useEnrollees, type PaymentFilter } from "./useEnrollees";

const emailOf = (e: EnrolleeData) => e.email || e.user?.email || "—";

export function AdminEnrollees() {
  const a = useEnrollees();
  const [selected, setSelected] = useState<EnrolleeData | null>(null);
  const batchOptions = Array.from({ length: a.counts.activeBatches }, (_, i) => `Batch ${i + 1}`);

  const exportCsv = () =>
    downloadCsv(`enrollees_page_${a.pagination.page}_${new Date().toISOString().slice(0, 10)}.csv`, [
      ["First Name", "Last Name", "Email", "Phone Number", "State", "Country", "University", "Referral Code", "Batch", "Payment Status", "Enrolled Date", "Year of Study"],
      ...a.enrollees.map((e) => [
        e.firstName,
        e.lastName,
        emailOf(e),
        e.phoneNumber,
        e.state || "N/A",
        e.country || "N/A",
        e.universityAttending || "N/A",
        e.referralCode || "N/A",
        e.batchName || "Not Assigned",
        e.isPaymentDone ? "Paid" : "Pending",
        new Date(e.createdAt).toLocaleDateString(),
        e.yearOfStudy || "N/A",
      ]),
    ]);

  return (
    <div>
      <PageHeader
        title="Enrollees"
        sub="Everyone who has applied, with payment and batch status."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={a.enrollees.length === 0}><Download /> Export page (CSV)</Button>
            <Button variant="outline" size="sm" onClick={a.refresh} loading={a.refreshing}>{!a.refreshing && <RefreshCw />} Refresh</Button>
          </>
        }
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile icon={Users} label="Total enrollees" value={a.counts.total} />
        <StatTile icon={UserCheck} label="Paid" value={a.counts.completed} />
        <StatTile icon={UserX} tone="warn" label="Awaiting payment" value={a.counts.inProgress} />
        <StatTile icon={Layers} tone="violet" label="Batches" value={a.counts.activeBatches} />
      </div>

      <Panel bodyClassName="p-0">
        <FilterBar>
          <SearchField label="Search enrollees" placeholder="Search by name, email, or phone…" value={a.search} onChange={a.setSearch} />
          <FilterSelect label="Batch" value={a.batch} onChange={a.setBatch}>
            <option value="all">All batches</option>
            <option value="unassigned">Not assigned</option>
            {batchOptions.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </FilterSelect>
          <FilterSelect label="Payment" value={a.payment} onChange={(v) => a.setPayment(v as PaymentFilter)}>
            <option value="all">All payments</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
          </FilterSelect>
          <Button variant="ghost" size="sm" onClick={a.reset}><RotateCcw /> Reset</Button>
        </FilterBar>

        {a.loading ? (
          <LoadingBlock label="Loading enrollees…" />
        ) : a.error ? (
          <SectionError message={a.error} onRetry={a.refresh} />
        ) : a.enrollees.length === 0 ? (
          <EmptyState icon={Users} title={a.search || a.batch !== "all" || a.payment !== "all" ? "No matching enrollees" : "No enrollees yet"} text="Applications will appear here." />
        ) : (
          <>
            <Table head={["Student", "Contact", "Location", "Batch", "Enrolled", "Payment", <span key="a" className="sr-only">Actions</span>]} minWidth={900}>
              {a.enrollees.map((e) => (
                <tr key={e.documentId} className="hover:bg-hover">
                  <td className="px-5 py-3">
                    <b className="block text-ink">{e.firstName} {e.lastName}</b>
                    <span className="text-xs text-ink-3">{e.currentEducationLevel ?? "—"}</span>
                  </td>
                  <td className="px-5 py-3"><span className="block text-ink-2">{emailOf(e)}</span><span className="text-xs text-ink-3">{formatPhone(e.phoneNumber)}</span></td>
                  <td className="px-5 py-3 text-ink-2">{[e.state, e.country].filter(Boolean).join(", ") || "—"}</td>
                  <td className="px-5 py-3 text-ink-2">{e.batchName ?? "Not assigned"}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-ink-2">{shortDate(e.createdAt)}</td>
                  <td className="px-5 py-3"><StatusPill tone={e.isPaymentDone ? "ok" : "warn"}>{e.isPaymentDone ? "Paid" : "Pending"}</StatusPill></td>
                  <td className="px-5 py-3 text-right">
                    <Button variant="ghost" size="sm" onClick={() => setSelected(e)} aria-label={`View ${e.firstName} ${e.lastName}`}><Eye /> View</Button>
                  </td>
                </tr>
              ))}
            </Table>
            <Pagination page={a.pagination.page} pageCount={a.pagination.pageCount} total={a.pagination.total} onPage={a.goTo} label="enrollees" />
          </>
        )}
      </Panel>

      <Modal isOpen={!!selected} onClose={() => setSelected(null)} title="Enrollee details" size="md">
        {selected && (
          <div className="pb-2">
            <div id="enrollee-print" className="rounded-xl border border-line p-5">
              <div className="flex items-start justify-between gap-3">
                <BrandMark subtitle={site.partnerLine} />
                <span className="font-mono text-xs text-ink-3">{studentNumber(selected.id)}</span>
              </div>
              <div className="mt-4 flex gap-4">
                {selected.passport?.url && (
                  // eslint-disable-next-line @next/next/no-img-element -- Strapi media URL
                  <img src={selected.passport.url} alt="Passport photograph" className="h-28 w-24 rounded-lg border border-line object-cover" />
                )}
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <h3 className="text-xl font-bold text-ink">{selected.firstName} {selected.lastName}</h3>
                  <p className="text-sm text-ink-2">{emailOf(selected)} · {formatPhone(selected.phoneNumber)}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <StatusPill tone={selected.isPaymentDone ? "ok" : "warn"}>{selected.isPaymentDone ? "Paid" : "Awaiting payment"}</StatusPill>
                    <StatusPill tone="neutral">{selected.batchName ?? "No batch"}</StatusPill>
                  </div>
                </div>
              </div>
              <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                {(
                  [
                    ["Category", selected.currentEducationLevel],
                    ["Plan", selected.planName],
                    ["Location", [selected.state, selected.country].filter(Boolean).join(", ")],
                    ["Institution", selected.universityAttending],
                    ["Year of study", selected.yearOfStudy],
                    ["Previous certification", selected.previousCertification],
                    ["NetAcad", selected.hasNetacadAccount ? `Yes${selected.netacadId ? ` · ${selected.netacadId}` : ""}` : "No"],
                    ["Free data", [selected.preferredNetwork, selected.numberForData && formatPhone(selected.numberForData)].filter(Boolean).join(" · ")],
                    ["Referral code", selected.referralCode],
                    ["Applied", shortDate(selected.createdAt)],
                  ] as [string, string | undefined][]
                ).map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[11px] font-bold uppercase tracking-[.5px] text-ink-3">{k}</dt>
                    <dd className="font-semibold text-ink [overflow-wrap:anywhere]">{v || "—"}</dd>
                  </div>
                ))}
              </dl>
              {selected.schoolIdCard?.url && (
                <a href={selected.schoolIdCard.url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-sm font-semibold text-brand-ink hover:underline print:hidden pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center">
                  Open school ID card
                </a>
              )}
            </div>
            <Button className="mt-4 w-full" onClick={() => printElement("enrollee-print")}><Printer /> Print</Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
