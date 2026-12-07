"use client";

import Link from "next/link";
import { Activity, CheckCircle2, Clock, Layers, RefreshCw, Users, Wallet } from "lucide-react";
import { GroupedBars, StatusBar } from "@/components/dashboard/charts";
import { EmptyState, LoadingBlock, PageHeader, Panel, SectionError, StatTile, StatusPill } from "@/components/dashboard/ui";
import { Button } from "@/components/ui/button";
import { naira, shortDate } from "@/lib/student/format";
import { useAdminOverview } from "./useAdminOverview";

const trendHint = (change: number) => (change ? `${change > 0 ? "+" : ""}${change}% vs last month` : "No change vs last month");

export function AdminOverview({ username }: { username: string }) {
  const o = useAdminOverview();
  const m = o.metrics.data;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Dashboard overview"
        sub={`Welcome back, ${username}. A snapshot of enrolments, revenue and batches.`}
        actions={<Button variant="outline" size="sm" onClick={o.reload}><RefreshCw /> Refresh</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {o.metrics.loading ? (
          [0, 1, 2, 3].map((i) => <div key={i} className="h-[92px] animate-pulse rounded-card border border-line bg-surface" />)
        ) : !m ? (
          <div className="sm:col-span-2 xl:col-span-4"><Panel><SectionError message={o.metrics.error ?? ""} onRetry={o.reload} /></Panel></div>
        ) : (
          <>
            <StatTile icon={Users} label="Total enrollees" value={m.totalEnrollees.value.toLocaleString()} hint={trendHint(m.totalEnrollees.change)} />
            <StatTile icon={Wallet} label="Revenue" value={naira(m.totalRevenue.value)} hint={trendHint(m.totalRevenue.change)} />
            <StatTile icon={CheckCircle2} label="Paid enrolments" value={m.completedPayments.value.toLocaleString()} hint={`${m.completedPayments.percentage}% of enrollees`} />
            <StatTile icon={Clock} tone="warn" label="Awaiting payment" value={m.inProgress.value.toLocaleString()} hint={`${m.inProgress.percentage}% of enrollees`} />
          </>
        )}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel title="Enrolments vs payments · last 6 months">
          {o.charts.loading ? <LoadingBlock /> : !o.charts.data ? <SectionError message={o.charts.error ?? ""} onRetry={o.reload} /> : (
            <GroupedBars
              aLabel="Enrolments"
              bLabel="Payments"
              data={o.charts.data.trends.map((t) => ({ label: t.label, a: t.enrolments, b: t.payments, tooltip: `${t.label}: ${t.enrolments} enrolments, ${t.payments} payments (${naira(t.revenue)})` }))}
            />
          )}
        </Panel>
        <Panel title="Payment status">
          {o.charts.loading ? <LoadingBlock /> : !o.charts.data ? <SectionError message={o.charts.error ?? ""} /> : (
            <StatusBar {...o.charts.data.status} />
          )}
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel title="Revenue by plan" bodyClassName="p-0">
          {o.charts.loading ? <LoadingBlock /> : !o.charts.data || o.charts.data.plans.length === 0 ? (
            <EmptyState icon={Wallet} title="No payments yet" />
          ) : (
            <ul className="divide-y divide-line-2">
              {o.charts.data.plans.map((p) => (
                <li key={p.planName} className="flex items-center gap-3 px-5 py-3 text-sm">
                  <span className="flex-1 font-semibold text-ink">{p.planName}</span>
                  <span className="text-ink-3">{p.count} payment{p.count === 1 ? "" : "s"}</span>
                  <b className="text-ink">{naira(p.revenue)}</b>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Batches" action={<Link href="/dashboard/schedule" className="text-sm font-semibold text-brand-ink hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center">Schedule</Link>} bodyClassName="p-0">
          {o.batches.loading ? <LoadingBlock /> : !o.batches.data ? <SectionError message={o.batches.error ?? ""} /> : Object.keys(o.batches.data).length === 0 ? (
            <EmptyState icon={Layers} title="No batches yet" text="Students are placed in batches when they pay." />
          ) : (
            <ul className="divide-y divide-line-2">
              {Object.entries(o.batches.data).sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true })).map(([name, count]) => (
                <li key={name} className="flex items-center gap-3 px-5 py-3 text-sm">
                  <span className="flex-1 font-semibold text-ink">{name}</span>
                  <span className="text-ink-2">{count} / 20 students</span>
                  <div className="h-2 w-20 overflow-hidden rounded-full bg-line-2"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (count / 20) * 100)}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Recent activity" action={<Link href="/dashboard/activity" className="text-sm font-semibold text-brand-ink hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center">Activity log</Link>} bodyClassName="p-0">
          {o.activity.loading ? <LoadingBlock /> : !o.activity.data ? <SectionError message={o.activity.error ?? ""} /> : o.activity.data.length === 0 ? (
            <EmptyState icon={Activity} title="No activity yet" />
          ) : (
            <ul className="divide-y divide-line-2">
              {o.activity.data.map((a) => (
                <li key={a.id} className="px-5 py-3 text-sm">
                  <p className="text-ink">{a.description}</p>
                  <p className="mt-0.5 flex items-center gap-2 text-xs text-ink-3">
                    {shortDate(a.timestamp)}
                    {a.severity !== "info" && <StatusPill tone={a.severity === "warning" ? "warn" : "bad"}>{a.severity}</StatusPill>}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
