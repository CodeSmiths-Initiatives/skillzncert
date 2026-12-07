"use client";

import { useState } from "react";
import { Copy, Gift, Share2, UserPlus } from "lucide-react";
import { getReferralsAction } from "@/actions/student/student.actions";
import { EmptyState, LoadingBlock, MockBadge, PageHeader, Panel, SectionError, StatTile, StatusPill } from "@/components/dashboard/ui";
import { Button } from "@/components/ui/button";
import { site } from "@/lib/config/site";
import { shortDate } from "@/lib/student/format";
import { useMockData } from "../useMock";

export function Referrals() {
  const { data, error, loading, reload } = useMockData(getReferralsAction);
  const [copied, setCopied] = useState(false);

  const shareText = data ? `Join me at ${site.name}! Use my referral code ${data.code} when you apply: ${site.url}` : "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(data?.code ?? "");
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable: the code is visible to copy by hand */
    }
  };

  return (
    <div>
      <PageHeader title="Refer a friend" sub={<span className="inline-flex items-center gap-2">Share your code with friends who want to get certified <MockBadge /></span>} />
      {loading ? (
        <Panel><LoadingBlock /></Panel>
      ) : error || !data ? (
        <Panel><SectionError message={error ?? "We couldn't load your referrals."} onRetry={reload} /></Panel>
      ) : (
        <div className="flex flex-col gap-5">
          <Panel>
            <div className="flex flex-wrap items-center gap-4">
              <span className="grid size-12 place-items-center rounded-[14px] bg-brand-soft text-brand-ink"><Gift className="size-6" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-ink-3">Your referral code</p>
                <p className="select-all font-mono text-2xl font-bold tracking-wider text-ink">{data.code}</p>
              </div>
              <Button variant="outline" onClick={copy}><Copy /> {copied ? "Copied" : "Copy code"}</Button>
              <Button asChild>
                <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer"><Share2 /> Share on WhatsApp</a>
              </Button>
            </div>
          </Panel>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
            <StatTile icon={UserPlus} label="Friends referred" value={data.referrals.length} />
            <StatTile icon={UserPlus} label="Enrolled (paid)" value={data.referrals.filter((r) => r.status === "paid").length} />
          </div>
          <Panel title="Your referrals" bodyClassName="p-0">
            {data.referrals.length === 0 ? (
              <EmptyState icon={UserPlus} title="No referrals yet" text="When a friend applies with your code, they'll show up here." />
            ) : (
              <ul className="divide-y divide-line-2">
                {data.referrals.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                    <span className="flex-1 font-semibold text-ink">{r.name}</span>
                    <span className="text-ink-3">Joined {shortDate(r.joinedAt)}</span>
                    <StatusPill tone={r.status === "paid" ? "ok" : "warn"}>{r.status === "paid" ? "Enrolled" : "Applied"}</StatusPill>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
