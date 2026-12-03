"use client";

import { useState, useTransition } from "react";
import { Check, Wifi, X } from "lucide-react";
import { adminListDataLinesAction, adminRecordDeliveryAction, adminSetLineRequestAction } from "@/actions/admin/admin-mock.actions";
import { EmptyState, LoadingBlock, MockBadge, PageHeader, Panel, SectionError, StatTile } from "@/components/dashboard/ui";
import { FilterBar, FilterSelect, SearchField, Table } from "@/components/dashboard/table";
import { FormAlert } from "@/components/form/FormAlert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { NETWORKS } from "@/lib/application/fields";
import { formatPhone } from "@/lib/application/phone";
import type { DataDelivery, DataLine } from "@/lib/types/free-data.types";
import { useAdminMock } from "../useAdminMock";

const netLabel = (v: string) => NETWORKS.find((n) => n.value === v)?.label ?? v;

export function AdminFreeData() {
  const { data, setData, error, loading, reload } = useAdminMock(adminListDataLinesAction);
  const [q, setQ] = useState("");
  const [network, setNetwork] = useState("");
  const [record, setRecord] = useState<{ line: DataLine; delivery: DataDelivery } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const lines = (data?.lines ?? []).filter((l) => (!network || l.network === network) && (!q || `${l.name} ${l.number}`.toLowerCase().includes(q.toLowerCase())));
  const thisMonth = (l: DataLine) => l.deliveries.find((d) => d.status === "scheduled") ?? null;
  const delivered = (l: DataLine) => l.deliveries.filter((d) => d.status === "delivered").length;

  const decide = (l: DataLine, status: "approved" | "declined") =>
    start(async () => {
      if (!l.pendingRequest) return;
      const r = await adminSetLineRequestAction({ userId: l.userId, requestId: l.pendingRequest.id, status });
      if (!r.ok) return setMsg(r.message);
      void reload();
    });

  return (
    <div>
      <PageHeader title="Free data" sub={<span className="inline-flex items-center gap-2">5GB monthly for 12 months, per paid student <MockBadge /></span>} />
      {msg && <div className="mb-4"><FormAlert>{msg}</FormAlert></div>}
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatTile icon={Wifi} label="Data lines" value={data?.lines.length ?? "…"} />
        <StatTile icon={Wifi} label="Due this cycle" value={data ? data.lines.filter((l) => thisMonth(l)).length : "…"} />
        <StatTile icon={Wifi} tone="warn" label="Line change requests" value={data ? data.lines.filter((l) => l.pendingRequest).length : "…"} />
      </div>
      <Panel bodyClassName="p-0">
        <FilterBar>
          <SearchField label="Search data lines" placeholder="Search student or number…" value={q} onChange={setQ} />
          <FilterSelect label="Network" value={network} onChange={setNetwork}>
            <option value="">All networks</option>
            {NETWORKS.map((n) => <option key={n.value} value={n.value}>{n.label}</option>)}
          </FilterSelect>
        </FilterBar>
        {loading ? <LoadingBlock /> : error ? <SectionError message={error} onRetry={reload} /> : lines.length === 0 ? (
          <EmptyState icon={Wifi} title="No data lines" text="Paid students' data lines appear here." />
        ) : (
          <Table head={["Student", "Data line", "Progress", "This month", "Line change", <span key="a" className="sr-only">Actions</span>]} minWidth={900}>
            {lines.map((l) => {
              const next = thisMonth(l);
              return (
                <tr key={l.userId} className="hover:bg-hover">
                  <td className="px-5 py-3 font-semibold text-ink">{l.name}</td>
                  <td className="px-5 py-3 text-ink-2">{netLabel(l.network)} · {formatPhone(l.number)}</td>
                  <td className="px-5 py-3 text-ink-2">{delivered(l)} of 12</td>
                  <td className="px-5 py-3 text-ink-2">{next ? `Month ${next.month}` : "Complete"}</td>
                  <td className="px-5 py-3">
                    {l.pendingRequest ? (
                      <span className="flex items-center gap-1.5">
                        <span className="text-xs text-ink-2">{netLabel(l.pendingRequest.network)} · {formatPhone(l.pendingRequest.number)}</span>
                        <Button size="icon-sm" variant="ghost" onClick={() => decide(l, "approved")} aria-label="Approve line change" disabled={pending}><Check /></Button>
                        <Button size="icon-sm" variant="ghost" onClick={() => decide(l, "declined")} aria-label="Decline line change" disabled={pending}><X /></Button>
                      </span>
                    ) : <span className="text-xs text-ink-3">—</span>}
                  </td>
                  <td className="px-5 py-3 text-right">
                    {next && <Button size="sm" variant="outline" onClick={() => setRecord({ line: l, delivery: next })}>Record transfer</Button>}
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
        {data && data.skipped > 0 && <p className="border-t border-line-2 px-5 py-3 text-xs text-ink-3">{data.skipped} paid enrolment{data.skipped === 1 ? "" : "s"} couldn&apos;t be matched to a user account and aren&apos;t shown.</p>}
      </Panel>
      <RecordTransfer record={record} onClose={() => setRecord(null)} onSaved={(d) => {
        setData((x) => x && { ...x, lines: x.lines.map((l) => (l.userId === record?.line.userId ? { ...l, deliveries: l.deliveries.map((y) => (y.month === d.month ? d : y)) } : l)) });
        setRecord(null);
      }} />
    </div>
  );
}

function RecordTransfer({ record, onClose, onSaved }: { record: { line: DataLine; delivery: DataDelivery } | null; onClose: () => void; onSaved: (d: DataDelivery) => void }) {
  const [method, setMethod] = useState<NonNullable<DataDelivery["method"]>>("VTU app");
  const [txn, setTxn] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const save = (status: "delivered" | "failed") =>
    start(async () => {
      if (!record) return;
      const r = await adminRecordDeliveryAction({ userId: record.line.userId, month: record.delivery.month, status, method, transactionId: txn });
      if (!r.ok) return setErr(r.message);
      setTxn("");
      setErr(null);
      onSaved(r.data);
    });
  return (
    <Modal isOpen={!!record} onClose={onClose} title="Record a data transfer" size="sm">
      {record && (
        <div className="flex flex-col gap-3 pb-2">
          <p className="text-sm text-ink-2">{record.line.name} · month {record.delivery.month} · {record.delivery.bundle} to {netLabel(record.line.network)} {formatPhone(record.line.number)}</p>
          {err && <FormAlert>{err}</FormAlert>}
          <Select aria-label="Method" value={method} onChange={(e) => setMethod(e.target.value as typeof method)}>
            <option>VTU app</option><option>Network app / USSD</option><option>Other</option>
          </Select>
          <Input placeholder="Transaction ID, e.g. TXN-48213907" value={txn} onChange={(e) => setTxn(e.target.value)} aria-label="Transaction ID" maxLength={60} />
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => save("delivered")} loading={pending}><Check /> Mark delivered</Button>
            <Button variant="outline" onClick={() => save("failed")} disabled={pending}><X /> Failed</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
