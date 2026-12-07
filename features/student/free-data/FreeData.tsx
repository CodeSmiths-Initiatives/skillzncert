"use client";

import { useState, useTransition } from "react";
import { Wifi } from "lucide-react";
import { getFreeDataAction, requestDataLineChangeAction } from "@/actions/student/student.actions";
import { EmptyState, LoadingBlock, MockBadge, PageHeader, Panel, SectionError, StatTile, StatusPill } from "@/components/dashboard/ui";
import { FormAlert } from "@/components/form/FormAlert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { NETWORKS } from "@/lib/application/fields";
import { formatPhone } from "@/lib/application/phone";
import { shortDate } from "@/lib/student/format";
import { cn } from "@/lib/utils";
import { useMockData } from "../useMock";

const netLabel = (v: string) => NETWORKS.find((n) => n.value === v)?.label ?? v;

export function FreeData() {
  const { data, setData, error, loading, reload } = useMockData(getFreeDataAction);
  const [network, setNetwork] = useState("");
  const [number, setNumber] = useState("");
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [pending, start] = useTransition();

  const delivered = data?.deliveries.filter((d) => d.status === "delivered").length ?? 0;

  const request = () =>
    start(async () => {
      const r = await requestDataLineChangeAction({ network, number });
      if (!r.ok) return setMsg({ tone: "error", text: r.message });
      setData((d) => (d ? { ...d, requests: [r.data, ...d.requests] } : d));
      setNetwork("");
      setNumber("");
      setMsg({ tone: "success", text: "Request sent. Your new line will be used from next month's delivery once approved." });
    });

  return (
    <div>
      <PageHeader title="Free data" sub={<span className="inline-flex items-center gap-2">5GB free data monthly for 12 months <MockBadge /></span>} />
      {loading ? (
        <Panel><LoadingBlock /></Panel>
      ) : error ? (
        <Panel><SectionError message={error} onRetry={reload} /></Panel>
      ) : !data || data.deliveries.length === 0 ? (
        <Panel>
          <EmptyState icon={Wifi} title="Free data starts after enrolment" text="Once your payment is confirmed, your first 5GB bundle is scheduled automatically." />
        </Panel>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4">
            <StatTile icon={Wifi} label="Delivered" value={`${delivered} of 12`} hint="5GB each month" />
            <StatTile icon={Wifi} label="Network" value={netLabel(data.network)} />
            <StatTile icon={Wifi} label="Data line" value={formatPhone(data.number)} />
          </div>
          <Panel title="12-month tracker">
            <div className="grid grid-cols-6 gap-2 sm:grid-cols-12" aria-label={`${delivered} of 12 months delivered`}>
              {data.deliveries.map((d) => (
                <div key={d.id} title={`Month ${d.month}: ${d.status}`} className={cn("grid h-12 place-items-center rounded-lg text-xs font-bold", d.status === "delivered" ? "bg-brand text-white" : d.status === "failed" ? "bg-accent-red-soft text-accent-red" : "bg-line-2 text-ink-3")}>
                  {d.month}
                </div>
              ))}
            </div>
          </Panel>
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel title="Delivery history" bodyClassName="p-0">
              <ul className="divide-y divide-line-2">
                {data.deliveries.map((d) => (
                  <li key={d.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                    <span className="w-20 font-semibold text-ink">Month {d.month}</span>
                    <span className="flex-1 text-ink-2">
                      {d.bundle} · {netLabel(d.network)} · {shortDate(d.deliveredAt ?? d.scheduledFor)}
                    </span>
                    <StatusPill tone={d.status === "delivered" ? "ok" : d.status === "failed" ? "bad" : "neutral"}>{d.status}</StatusPill>
                  </li>
                ))}
              </ul>
            </Panel>
            <Panel title="Change your data line">
              <div className="flex flex-col gap-3">
                {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
                <Select value={network} onChange={(e) => setNetwork(e.target.value)} aria-label="Network">
                  <option value="">Choose network</option>
                  {NETWORKS.map((n) => (
                    <option key={n.value} value={n.value}>{n.label}</option>
                  ))}
                </Select>
                <Input type="tel" inputMode="tel" placeholder="0803 123 4567" maxLength={18} value={number} onChange={(e) => setNumber(e.target.value)} aria-label="New number" />
                <Button onClick={request} loading={pending} disabled={!network || !number}>Request change</Button>
                {data.requests.length > 0 && (
                  <ul className="divide-y divide-line-2 text-sm">
                    {data.requests.map((r) => (
                      <li key={r.id} className="flex items-center justify-between py-2">
                        <span className="text-ink-2">{netLabel(r.network)} · {formatPhone(r.number)}</span>
                        <StatusPill tone={r.status === "approved" ? "ok" : r.status === "declined" ? "bad" : "warn"}>{r.status}</StatusPill>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
