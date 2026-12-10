"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, PieChart, Printer } from "lucide-react";
import { getRevenueShareAction, type RevenueReport } from "@/actions/admin/admin.actions";
import { BrandMark } from "@/components/brand/BrandMark";
import { EmptyState, LoadingBlock, MockBadge, PageHeader, Panel, SectionError, StatTile } from "@/components/dashboard/ui";
import { FilterBar, FilterSelect, Table } from "@/components/dashboard/table";
import { Button } from "@/components/ui/button";
import { downloadCsv } from "@/lib/csv";
import { site } from "@/lib/config/site";
import { naira, shortDate } from "@/lib/student/format";
import { printElement } from "@/lib/student/print";

/** Revenue sharing (flag only until finance confirms). Figures are computed on the server. */
function monthStart() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

export function RevenueSharing() {
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState("");
  const [planId, setPlanId] = useState("");
  const [report, setReport] = useState<RevenueReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const r = await getRevenueShareAction({ from, to, planId }).catch(() => ({ ok: false as const, message: "We couldn't load the report." }));
    if (r.ok) setReport(r.data);
    else setError(r.message);
    setLoading(false);
  }, [from, to, planId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load on filter change
    void load();
  }, [load]);

  const exportCsv = () =>
    report &&
    downloadCsv(`revenue-share-${from || "all"}-${to || "now"}.csv`, [
      ["Partner", "Share %", "Amount (NGN)"],
      ...report.partners.map((p) => [p.name, p.percent, p.amount]),
      [],
      ["Date", "Reference", "Student", "Plan", "Paid (NGN)", "Shareable (NGN)"],
      ...report.rows.map((r) => [shortDate(r.date), r.reference, r.student, r.plan, r.paid, r.base]),
    ]);

  return (
    <div>
      <PageHeader
        title="Revenue sharing"
        sub={<span className="inline-flex items-center gap-2">Split of real payments between partners <MockBadge /></span>}
        actions={
          report && report.rows.length > 0 && (
            <>
              <Button variant="outline" size="sm" onClick={exportCsv}><Download /> Export CSV</Button>
              <Button variant="outline" size="sm" onClick={() => printElement("revenue-report")}><Printer /> Print report</Button>
            </>
          )
        }
      />
      <Panel bodyClassName="p-0">
        <FilterBar>
          <label className="flex items-center gap-1.5 text-xs text-ink-3">From
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-10 rounded-[11px] border border-line bg-surface px-2 text-sm text-ink pointer-coarse:h-11 pointer-coarse:text-base" />
          </label>
          <label className="flex items-center gap-1.5 text-xs text-ink-3">To
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-10 rounded-[11px] border border-line bg-surface px-2 text-sm text-ink pointer-coarse:h-11 pointer-coarse:text-base" />
          </label>
          <FilterSelect label="Plan" value={planId} onChange={setPlanId}>
            <option value="">All plans</option>
            <option value="gold">Gold</option>
            <option value="silver">Silver</option>
            <option value="bronze">Bronze</option>
            <option value="gold-siwes">Gold (IT & SIWES)</option>
            <option value="silver-siwes">Silver (IT & SIWES)</option>
            <option value="bronze-siwes">Bronze (IT & SIWES)</option>
          </FilterSelect>
        </FilterBar>
        {loading && !report ? (
          <LoadingBlock label="Calculating…" />
        ) : error ? (
          <SectionError message={error} onRetry={load} />
        ) : !report || report.rows.length === 0 ? (
          <EmptyState icon={PieChart} title="No payments in this period" text="Choose a different date range." />
        ) : (
          <div id="revenue-report" className="p-5">
            <div className="mb-4 hidden print:block">
              <BrandMark subtitle={site.partnerLine} document />
              <h2 className="mt-3 text-lg font-bold">Revenue sharing report · {from || "start"} to {to || "today"}</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <StatTile icon={PieChart} label="Shareable revenue" value={naira(report.totalBase)} hint={report.includesProcessingFee ? "Includes the ₦2,000 processing fee" : "Excludes the ₦2,000 processing fee"} />
              <StatTile icon={PieChart} label="Total received" value={naira(report.totalPaid)} hint={`${report.rows.length} payments`} />
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              {report.partners.map((p) => (
                <div key={p.id} className="rounded-xl border border-line p-4">
                  <p className="text-xs font-semibold text-ink-3">{p.name}</p>
                  <p className="mt-1 text-lg font-bold text-ink">{naira(p.amount)}</p>
                  <p className="text-xs text-ink-3">{p.percent}%</p>
                </div>
              ))}
            </div>
            <div className="-mx-5 mt-5 border-t border-line-2">
              <Table head={["Date", "Reference", "Student", "Plan", "Paid", "Shareable"]} minWidth={760}>
                {report.rows.map((r, i) => (
                  <tr key={`${r.reference}-${i}`}>
                    <td className="whitespace-nowrap px-5 py-2.5 text-ink-2">{shortDate(r.date)}</td>
                    <td className="max-w-[160px] truncate px-5 py-2.5 font-mono text-xs text-ink-2">{r.reference}</td>
                    <td className="px-5 py-2.5 text-ink">{r.student}</td>
                    <td className="px-5 py-2.5 text-ink-2">{r.plan}</td>
                    <td className="whitespace-nowrap px-5 py-2.5 text-right text-ink-2">{naira(r.paid)}</td>
                    <td className="whitespace-nowrap px-5 py-2.5 text-right font-bold text-ink">{naira(r.base)}</td>
                  </tr>
                ))}
              </Table>
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
}
