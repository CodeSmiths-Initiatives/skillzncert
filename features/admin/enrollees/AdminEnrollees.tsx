"use client";

import { useState } from "react";
import { Download, Eye, Layers, RefreshCw, RotateCcw, UserCheck, UserPlus, Users, UserX } from "lucide-react";
import { EmptyState, LoadingBlock, PageHeader, Panel, SectionError, StatTile, StatusPill } from "@/components/dashboard/ui";
import { FilterBar, FilterSelect, Pagination, SearchField, Table } from "@/components/dashboard/table";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatPhone } from "@/lib/application/phone";
import { ADMIN_TOOLS_ENABLED } from "@/lib/config/features";
import { downloadCsv } from "@/lib/csv";
import type { EnrolleeData } from "@/lib/services/enrollment.service";
import { shortDate } from "@/lib/student/format";
import { FormAlert } from "@/components/form/FormAlert";
import { SET_PASSWORD_EMAIL_FAILED, type AddEnrolleeResult } from "@/lib/application/admin-enrollee";
import { EnrolleeForm } from "./EnrolleeForm";
import { EnrolleeModal, type EnrolleeTab } from "./EnrolleeModal";
import { useEnrollees, type PaymentFilter } from "./useEnrollees";

const emailOf = (e: EnrolleeData) => e.email || e.user?.email || "—";

export function AdminEnrollees() {
  const a = useEnrollees();
  const [selected, setSelected] = useState<{ documentId: string; tab: EnrolleeTab } | null>(null);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const onAdded = (r: AddEnrolleeResult, recordPayment: boolean) => {
    setAdding(false);
    setAdded(
      r.emailSent
        ? { tone: "success", text: `${r.name} added. We've emailed ${r.email} a link to set their password.` }
        : { tone: "error", text: `${r.name} added. ${SET_PASSWORD_EMAIL_FAILED}` }
    );
    a.refresh();
    if (recordPayment && r.documentId) setSelected({ documentId: r.documentId, tab: "payment" });
  };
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
            {ADMIN_TOOLS_ENABLED && <Button size="sm" onClick={() => { setAdded(null); setAdding(true); }}><UserPlus /> Add enrollee</Button>}
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={a.enrollees.length === 0}><Download /> Export page (CSV)</Button>
            <Button variant="outline" size="sm" onClick={a.refresh} loading={a.refreshing}>{!a.refreshing && <RefreshCw />} Refresh</Button>
          </>
        }
      />
      {added && (
        <div className="mb-4">
          <FormAlert tone={added.tone}>{added.text}</FormAlert>
        </div>
      )}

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
                    <Button variant="ghost" size="sm" onClick={() => setSelected({ documentId: e.documentId, tab: "profile" })} aria-label={`View ${e.firstName} ${e.lastName}`}><Eye /> View</Button>
                  </td>
                </tr>
              ))}
            </Table>
            <Pagination page={a.pagination.page} pageCount={a.pagination.pageCount} total={a.pagination.total} onPage={a.goTo} label="enrollees" />
          </>
        )}
      </Panel>

      {ADMIN_TOOLS_ENABLED && (
        <Modal isOpen={adding} onClose={() => setAdding(false)} title="Add enrollee" size="md">
          <p className="mb-4 text-sm text-ink-2">Register a student who signed up at the office or by phone. They get an email to set their password.</p>
          <EnrolleeForm mode="add" onAdded={onAdded} onCancel={() => setAdding(false)} />
        </Modal>
      )}

      <EnrolleeModal documentId={selected?.documentId ?? null} initialTab={selected?.tab} onClose={() => setSelected(null)} onChanged={a.refresh} />
    </div>
  );
}
