"use client";

import { useState } from "react";
import { Bell, Megaphone } from "lucide-react";
import { getAnnouncementsAction, markAnnouncementReadAction } from "@/actions/student/student.actions";
import { EmptyState, LoadingBlock, MockBadge, PageHeader, Panel, SectionError, StatusPill } from "@/components/dashboard/ui";
import type { Announcement } from "@/lib/types/announcement.types";
import { shortDate } from "@/lib/student/format";
import { cn } from "@/lib/utils";
import { useMockData } from "../useMock";

type Filter = "all" | "unread" | "important";

export function Announcements() {
  const { data, setData, error, loading, reload } = useMockData(getAnnouncementsAction);
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<string | null>(null);

  const list = (data ?? []).filter((a) => filter === "all" || (filter === "unread" ? !a.read : a.important));

  const toggle = (a: Announcement) => {
    setOpen((o) => (o === a.id ? null : a.id));
    if (!a.read) {
      setData((d) => d?.map((x) => (x.id === a.id ? { ...x, read: true } : x)) ?? d);
      void markAnnouncementReadAction(a.id);
    }
  };

  return (
    <div>
      <PageHeader title="Announcements" sub={<span className="inline-flex items-center gap-2">News from Skillz&apos;n&apos;Cert <MockBadge /></span>} />
      <Panel bodyClassName="p-0">
        <div role="tablist" aria-label="Filter" className="flex gap-1 border-b border-line-2 p-3">
          {(
            [
              ["all", "All"],
              ["unread", "Unread"],
              ["important", "Important"],
            ] as [Filter, string][]
          ).map(([k, l]) => (
            <button
              key={k}
              role="tab"
              aria-selected={filter === k}
              onClick={() => setFilter(k)}
              className={cn("rounded-lg px-3 py-1.5 text-sm font-semibold pointer-coarse:min-h-11 pointer-coarse:min-w-11", filter === k ? "bg-brand-soft text-brand-ink" : "text-ink-3 hover:text-ink")}
            >
              {l}
            </button>
          ))}
        </div>
        {loading ? (
          <LoadingBlock />
        ) : error ? (
          <SectionError message={error} onRetry={reload} />
        ) : list.length === 0 ? (
          <EmptyState icon={Bell} title={filter === "all" ? "No announcements yet" : "Nothing here"} text="New announcements will appear here." />
        ) : (
          <ul className="divide-y divide-line-2">
            {list.map((a) => (
              <li key={a.id}>
                <button onClick={() => toggle(a)} aria-expanded={open === a.id} className="flex w-full items-start gap-3 px-5 py-4 text-left hover:bg-hover">
                  <span className={cn("mt-0.5 grid size-9 shrink-0 place-items-center rounded-[11px]", a.important ? "bg-accent-red-soft text-accent-red" : "bg-brand-soft text-brand-ink")}>
                    <Megaphone className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <b className={cn("text-ink", !a.read && "font-extrabold")}>{a.title}</b>
                      {!a.read && <span className="size-2 rounded-full bg-dot-red" aria-label="Unread" />}
                      {a.important && <StatusPill tone="bad">Important</StatusPill>}
                    </span>
                    <span className="mt-0.5 block text-xs text-ink-3">
                      {shortDate(a.publishedAt)} · {a.category}
                    </span>
                    {open === a.id && <span className="mt-2 block text-sm leading-relaxed text-ink-2">{a.body}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
