"use client";

import { useState, useTransition } from "react";
import { Info, Save } from "lucide-react";
import { adminGetPaymentSettingsAction, adminSavePaymentSettingsAction } from "@/actions/admin/admin-mock.actions";
import { LoadingBlock, MockBadge, PageHeader, Panel, SectionError } from "@/components/dashboard/ui";
import { Table } from "@/components/dashboard/table";
import { FormAlert } from "@/components/form/FormAlert";
import { Button } from "@/components/ui/button";
import type { PaymentSettings as Settings } from "@/lib/services/payment-settings.service";
import { naira, shortDate } from "@/lib/student/format";
import { useAdminMock } from "../useAdminMock";

const CAT = { online: "Online Class", siwes: "IT & SIWES", "post-secondary": "Post Secondary" } as const;
const toNaira = (k: number) => Math.round(k) / 100;
const toKobo = (n: string) => Math.round(Number(n || 0) * 100);

export function PaymentSettings() {
  const { data, error, loading, reload } = useAdminMock(adminGetPaymentSettingsAction);
  const [draft, setDraft] = useState<Settings | null>(null);
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const d = draft ?? data?.draft ?? null;

  const edit = (i: number, key: "amountKobo" | "firstKobo" | "subsequentKobo", value: string) =>
    setDraft((x) => {
      const base = x ?? data!.draft;
      return { ...base, plans: base.plans.map((p, j) => (j === i ? { ...p, [key]: toKobo(value) } : p)) };
    });

  const save = () =>
    start(async () => {
      if (!d) return;
      const r = await adminSavePaymentSettingsAction(d);
      setMsg(r.ok ? { tone: "success", text: "Draft saved. Checkout still uses the live prices." } : { tone: "error", text: r.message });
      if (r.ok) setDraft(r.data);
    });

  return (
    <div>
      <PageHeader title="Payment settings" sub={<span className="inline-flex items-center gap-2">Plans and processing fee <MockBadge /></span>} actions={d && <Button size="sm" onClick={save} loading={pending}>{!pending && <Save />} Save draft</Button>} />
      <div className="mb-4 flex gap-3 rounded-xl border border-[#fde68a] bg-warn-soft px-4 py-3 text-sm text-warn">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span><b>Preview: changes don&apos;t affect checkout.</b> Live prices come from the code (payment-plans.ts) until the Plan collection exists in Strapi.</span>
      </div>
      {msg && <div className="mb-4"><FormAlert tone={msg.tone}>{msg.text}</FormAlert></div>}
      {loading ? <Panel><LoadingBlock /></Panel> : error || !d || !data ? <Panel><SectionError message={error ?? "Couldn't load settings."} onRetry={reload} /></Panel> : (
        <div className="flex flex-col gap-5">
          <Panel title="Processing fee">
            <p className="text-sm text-ink-2">Live: <b className="text-ink">{naira(toNaira(data.live.feeKobo))}</b> per online payment.</p>
            <label className="mt-3 flex max-w-xs items-center gap-2 text-sm">
              Draft (₦)
              <input type="number" min={0} value={toNaira(d.feeKobo)} onChange={(e) => setDraft({ ...d, feeKobo: toKobo(e.target.value) })} className="h-10 w-32 rounded-[11px] border border-line bg-surface px-3 text-ink pointer-coarse:h-11 pointer-coarse:text-base" />
            </label>
          </Panel>
          <Panel title="Plans" action={d.savedAt && <span className="text-xs text-ink-3">Draft saved {shortDate(d.savedAt)}</span>} bodyClassName="p-0">
            <Table head={["Category", "Plan", "Instalments", "Total (₦)", "First (₦)", "Each next (₦)", "Live total"]} minWidth={900}>
              {d.plans.map((p, i) => (
                <tr key={`${p.category}-${p.tier}`}>
                  <td className="px-5 py-2.5 text-ink-2">{CAT[p.category]}</td>
                  <td className="px-5 py-2.5 font-semibold text-ink">{p.name}</td>
                  <td className="px-5 py-2.5 text-ink-2">{p.instalments}{p.instalments > 1 ? ` · every ${p.intervalMonths} mo` : ""}</td>
                  {(["amountKobo", "firstKobo", "subsequentKobo"] as const).map((k) => (
                    <td key={k} className="px-5 py-2.5">
                      <input type="number" min={0} aria-label={`${p.name} ${k}`} value={toNaira(p[k])} onChange={(e) => edit(i, k, e.target.value)} disabled={k === "subsequentKobo" && p.instalments === 1}
                        className="h-9 w-28 rounded-[10px] border border-line bg-surface px-2 text-sm text-ink disabled:opacity-40 pointer-coarse:h-11 pointer-coarse:text-base" />
                    </td>
                  ))}
                  <td className="px-5 py-2.5 text-ink-3">{naira(toNaira(data.live.plans[i]?.amountKobo ?? 0))}</td>
                </tr>
              ))}
            </Table>
          </Panel>
        </div>
      )}
    </div>
  );
}
