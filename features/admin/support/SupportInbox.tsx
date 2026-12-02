"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Inbox, RotateCcw, Send } from "lucide-react";
import { adminListTicketsAction, adminReplyTicketAction, adminSetTicketStatusAction } from "@/actions/admin/admin-mock.actions";
import { EmptyState, LoadingBlock, MockBadge, PageHeader, Panel, SectionError, StatusPill } from "@/components/dashboard/ui";
import { FilterBar, FilterSelect, SearchField } from "@/components/dashboard/table";
import { FormAlert } from "@/components/form/FormAlert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { InboxTicket } from "@/lib/services/support-ticket.service";
import { shortDate } from "@/lib/student/format";
import { cn } from "@/lib/utils";
import { useAdminMock } from "../useAdminMock";

export function SupportInbox() {
  const { data, setData, error, loading, reload } = useAdminMock(adminListTicketsAction);
  const [status, setStatus] = useState("open");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const list = (data ?? []).filter((t) => (status === "all" || t.status === status) && (!q || `${t.subject} ${t.studentName} ${t.studentEmail}`.toLowerCase().includes(q.toLowerCase())));
  const update = (t: Partial<InboxTicket> & { id: string }) => setData((d) => d?.map((x) => (x.id === t.id ? { ...x, ...t } : x)) ?? d);

  return (
    <div>
      <PageHeader title="Support inbox" sub={<span className="inline-flex items-center gap-2">Students&apos; requests <MockBadge /></span>} />
      <Panel bodyClassName="p-0">
        <FilterBar>
          <SearchField label="Search tickets" placeholder="Search subject or student…" value={q} onChange={setQ} />
          <FilterSelect label="Status" value={status} onChange={setStatus}>
            <option value="open">Open</option><option value="answered">Answered</option><option value="resolved">Resolved</option><option value="all">All</option>
          </FilterSelect>
        </FilterBar>
        {loading ? <LoadingBlock /> : error ? <SectionError message={error} onRetry={reload} /> : list.length === 0 ? (
          <EmptyState icon={Inbox} title={status === "open" ? "Inbox zero" : "No tickets"} text="Students' requests appear here." />
        ) : (
          <ul className="divide-y divide-line-2">
            {list.map((t) => <TicketItem key={t.id} t={t} open={openId === t.id} onToggle={() => setOpenId((o) => (o === t.id ? null : t.id))} onUpdate={update} />)}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function TicketItem({ t, open, onToggle, onUpdate }: { t: InboxTicket; open: boolean; onToggle: () => void; onUpdate: (t: Partial<InboxTicket> & { id: string }) => void }) {
  const [reply, setReply] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const send = () =>
    start(async () => {
      const r = await adminReplyTicketAction({ userId: t.userId, ticketId: t.id, message: reply });
      if (!r.ok) return setErr(r.message);
      setReply("");
      setErr(null);
      onUpdate({ ...r.data, id: t.id });
    });
  const setStatus = (status: "resolved" | "open") =>
    start(async () => {
      const r = await adminSetTicketStatusAction({ userId: t.userId, ticketId: t.id, status });
      if (!r.ok) return setErr(r.message);
      onUpdate({ ...r.data, id: t.id });
    });

  return (
    <li>
      <button onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-5 py-4 text-left hover:bg-hover">
        <span className="min-w-0 flex-1">
          <b className="block truncate text-ink">{t.subject}</b>
          <span className="text-xs text-ink-3">{t.studentName ?? `Student #${t.userId}`}{t.studentEmail ? ` · ${t.studentEmail}` : ""} · {t.category} · updated {shortDate(t.updatedAt)}</span>
        </span>
        <StatusPill tone={t.status === "resolved" ? "ok" : t.status === "answered" ? "info" : "warn"}>{t.status}</StatusPill>
      </button>
      {open && (
        <div className="space-y-2.5 px-5 pb-4">
          {t.messages.map((m) => (
            <div key={m.id} className={cn("max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm", m.from === "support" ? "ml-auto bg-brand-soft" : "bg-surface-2")}>
              <p className="text-ink">{m.body}</p>
              <p className="mt-1 text-[11px] text-ink-3">{m.from === "support" ? "Support" : t.studentName ?? "Student"} · {shortDate(m.at)}</p>
            </div>
          ))}
          {err && <FormAlert>{err}</FormAlert>}
          <Textarea value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a reply…" aria-label="Reply" maxLength={2000} className="min-h-20" />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={send} loading={pending} disabled={!reply.trim()}><Send /> Send reply</Button>
            {t.status !== "resolved" ? (
              <Button size="sm" variant="outline" onClick={() => setStatus("resolved")} disabled={pending}><CheckCircle2 /> Mark resolved</Button>
            ) : (
              <Button size="sm" variant="outline" onClick={() => setStatus("open")} disabled={pending}><RotateCcw /> Reopen</Button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}
