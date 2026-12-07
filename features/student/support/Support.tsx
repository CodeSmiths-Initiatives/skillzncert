"use client";

import { useState, useTransition } from "react";
import { LifeBuoy, MessageCircle, Send } from "lucide-react";
import { createTicketAction, getTicketsAction, replyToTicketAction } from "@/actions/student/student.actions";
import { EmptyState, LoadingBlock, MockBadge, PageHeader, Panel, SectionError, StatusPill } from "@/components/dashboard/ui";
import { FormAlert } from "@/components/form/FormAlert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { site } from "@/lib/config/site";
import type { SupportTicket, TicketCategory } from "@/lib/types/support.types";
import { shortDate } from "@/lib/student/format";
import { cn } from "@/lib/utils";
import { useMockData } from "../useMock";

const TOPICS: [TicketCategory, string][] = [
  ["payment", "Payments"],
  ["class", "Classes & schedule"],
  ["data", "Free data"],
  ["account", "Account & profile"],
  ["other", "Something else"],
];

const FAQ = [
  ["How do I pay my next instalment?", "Go to Payments and press Pay now on your next instalment. Only the earliest unpaid instalment can be paid."],
  ["When will I get my batch?", "You're placed in a batch automatically when your payment is confirmed. It shows on Class schedule."],
  ["Can I change my class time?", "Yes. Use Change batch on the Class schedule page and admissions will reply within 2 working days."],
  ["I was charged but my payment isn't showing", "Don't pay again. Open Payment history, or contact us with the payment reference from your Paystack email."],
];

export function Support() {
  const { data, setData, error, loading, reload } = useMockData(getTicketsAction);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState<TicketCategory | "">("");
  const [message, setMessage] = useState("");
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const send = () =>
    start(async () => {
      const r = await createTicketAction({ subject, category, message });
      if (!r.ok) return setMsg({ tone: "error", text: r.message });
      setData((d) => [r.data, ...(d ?? [])]);
      setSubject("");
      setCategory("");
      setMessage("");
      setOpenId(r.data.id);
      setMsg({ tone: "success", text: "Request sent. We usually reply within a few hours on weekdays." });
    });

  return (
    <div>
      <PageHeader title="Support" sub={<span className="inline-flex items-center gap-2">Ask us anything about your enrolment <MockBadge /></span>} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Panel title="My requests" bodyClassName="p-0">
          {loading ? (
            <LoadingBlock />
          ) : error ? (
            <SectionError message={error} onRetry={reload} />
          ) : !data || data.length === 0 ? (
            <EmptyState icon={LifeBuoy} title="No requests yet" text="Send us a message and it will appear here." />
          ) : (
            <ul className="divide-y divide-line-2">
              {data.map((t) => (
                <TicketRow key={t.id} ticket={t} open={openId === t.id} onToggle={() => setOpenId((o) => (o === t.id ? null : t.id))} onUpdate={(u) => setData((d) => d?.map((x) => (x.id === u.id ? u : x)) ?? d)} />
              ))}
            </ul>
          )}
        </Panel>

        <div className="flex flex-col gap-5">
          <Panel title="Send a request">
            <div className="flex flex-col gap-3">
              {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
              <Select value={category} onChange={(e) => setCategory(e.target.value as TicketCategory)} aria-label="Topic">
                <option value="">Choose a topic</option>
                {TOPICS.map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </Select>
              <Input placeholder="Subject" maxLength={120} value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject" />
              <Textarea placeholder="How can we help?" maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} aria-label="Message" />
              <Button onClick={send} loading={pending}><Send /> Send request</Button>
              <a href={site.whatsapp.askUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-brand-ink hover:underline pointer-coarse:min-h-11">
                <MessageCircle className="size-4" /> Or ask us on WhatsApp
              </a>
            </div>
          </Panel>
          <Panel title="Common questions" bodyClassName="p-0">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group border-b border-line-2 px-5 py-3 last:border-0">
                <summary className="flex min-h-11 cursor-pointer list-none items-center text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">{q}</summary>
                <p className="mt-2 text-sm text-ink-2">{a}</p>
              </details>
            ))}
          </Panel>
        </div>
      </div>
    </div>
  );
}

function TicketRow({ ticket, open, onToggle, onUpdate }: { ticket: SupportTicket; open: boolean; onToggle: () => void; onUpdate: (t: SupportTicket) => void }) {
  const [reply, setReply] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const send = () =>
    start(async () => {
      const r = await replyToTicketAction({ ticketId: ticket.id, message: reply });
      if (!r.ok) return setErr(r.message);
      setErr(null);
      setReply("");
      onUpdate(r.data);
    });

  return (
    <li>
      <button onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-5 py-4 text-left hover:bg-hover">
        <span className="min-w-0 flex-1">
          <b className="block truncate text-ink">{ticket.subject}</b>
          <span className="text-xs text-ink-3">Updated {shortDate(ticket.updatedAt)} · {ticket.messages.length} message{ticket.messages.length === 1 ? "" : "s"}</span>
        </span>
        <StatusPill tone={ticket.status === "resolved" ? "ok" : ticket.status === "answered" ? "info" : "warn"}>{ticket.status}</StatusPill>
      </button>
      {open && (
        <div className="space-y-2.5 px-5 pb-4">
          {ticket.messages.map((m) => (
            <div key={m.id} className={cn("max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm", m.from === "student" ? "ml-auto bg-brand-soft text-ink" : "bg-surface-2 text-ink")}>
              <p>{m.body}</p>
              <p className="mt-1 text-[11px] text-ink-3">{m.from === "student" ? "You" : "Support"} · {shortDate(m.at)}</p>
            </div>
          ))}
          {err && <FormAlert>{err}</FormAlert>}
          <div className="flex gap-2">
            <Input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a reply" aria-label="Reply" className="h-10" />
            <Button size="sm" onClick={send} loading={pending} disabled={!reply.trim()}>Reply</Button>
          </div>
        </div>
      )}
    </li>
  );
}
