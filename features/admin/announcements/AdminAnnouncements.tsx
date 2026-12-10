"use client";

import { useState, useTransition } from "react";
import { Megaphone, Pin, PinOff, Send, Trash2 } from "lucide-react";
import { adminCreateAnnouncementAction, adminDeleteAnnouncementAction, adminListAnnouncementsAction, adminPinAnnouncementAction } from "@/actions/admin/admin-mock.actions";
import { EmptyState, LoadingBlock, MockBadge, PageHeader, Panel, SectionError, StatusPill } from "@/components/dashboard/ui";
import { SearchField } from "@/components/dashboard/table";
import { FormAlert } from "@/components/form/FormAlert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { shortDate } from "@/lib/student/format";
import { CATEGORY_LABELS } from "@/lib/payments/pricing";
import { isCategoryOffered } from "@/lib/plan-intent";
import type { AnnouncementAudience, AnnouncementCategory, AnnouncementPriority } from "@/lib/types/announcement.types";
import { useAdminMock } from "../useAdminMock";

const AUDIENCE: Record<AnnouncementAudience, string> = { all: "Everyone", ...CATEGORY_LABELS };
// Audiences offered when writing (Graduate only with its switch on); saved ones still show their label
const AUDIENCE_OPTIONS = (Object.keys(AUDIENCE) as AnnouncementAudience[]).filter((a) => a === "all" || isCategoryOffered(a));

export function AdminAnnouncements() {
  const { data, setData, error, loading, reload } = useAdminMock(adminListAnnouncementsAction);
  const [form, setForm] = useState({ title: "", body: "", category: "general" as AnnouncementCategory, priority: "normal" as AnnouncementPriority, audience: "all" as AnnouncementAudience, pinned: false });
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [q, setQ] = useState("");
  const [pending, start] = useTransition();

  const post = () =>
    start(async () => {
      const r = await adminCreateAnnouncementAction(form);
      if (!r.ok) return setMsg({ tone: "error", text: r.message });
      setData((d) => [r.data, ...(d ?? [])]);
      setForm((f) => ({ ...f, title: "", body: "", pinned: false }));
      setMsg({ tone: "success", text: "Announcement posted." });
    });

  const pin = (id: string, pinned: boolean) =>
    start(async () => {
      const r = await adminPinAnnouncementAction(id, pinned);
      if (r.ok) setData((d) => d?.map((a) => (a.id === id ? r.data : a)) ?? d);
      else setMsg({ tone: "error", text: r.message });
    });

  const remove = (id: string) =>
    start(async () => {
      if (!window.confirm("Delete this announcement? Students will no longer see it.")) return;
      const r = await adminDeleteAnnouncementAction(id);
      if (r.ok) setData((d) => d?.filter((a) => a.id !== id) ?? d);
      else setMsg({ tone: "error", text: r.message });
    });

  const list = (data ?? []).filter((a) => !q || `${a.title} ${a.body}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div>
      <PageHeader title="Announcements" sub={<span className="inline-flex items-center gap-2">Post news to students <MockBadge /></span>} />
      <div className="grid gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
        <Panel title="New announcement">
          <div className="flex flex-col gap-3">
            {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
            <Input placeholder="e.g. Classes resume on Monday" maxLength={120} value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} aria-label="Title" />
            <Textarea placeholder="Message" maxLength={2000} value={form.body} onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))} aria-label="Message" />
            <div className="grid grid-cols-2 gap-2">
              <Select aria-label="Category" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as AnnouncementCategory }))}>
                <option value="general">General</option><option value="class">Class</option><option value="payment">Payment</option><option value="event">Event</option>
              </Select>
              <Select aria-label="Priority" value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value as AnnouncementPriority }))}>
                <option value="normal">Normal</option><option value="important">Important</option><option value="urgent">Urgent</option>
              </Select>
            </div>
            <Select aria-label="Audience" value={form.audience} onChange={(e) => setForm((f) => ({ ...f, audience: e.target.value as AnnouncementAudience }))}>
              {AUDIENCE_OPTIONS.map((v) => <option key={v} value={v}>{AUDIENCE[v]}</option>)}
            </Select>
            <label className="flex items-center gap-2 text-sm text-ink-2">
              <input type="checkbox" checked={form.pinned} onChange={(e) => setForm((f) => ({ ...f, pinned: e.target.checked }))} className="size-4 accent-[var(--brand)]" />
              Pin to the top
            </label>
            <Button onClick={post} loading={pending}><Send /> Post announcement</Button>
          </div>
        </Panel>
        <Panel title="Posted" action={<div className="w-56"><SearchField label="Search announcements" placeholder="Search announcements…" value={q} onChange={setQ} /></div>} bodyClassName="p-0">
          {loading ? <LoadingBlock /> : error ? <SectionError message={error} onRetry={reload} /> : list.length === 0 ? (
            <EmptyState icon={Megaphone} title="No announcements" text="Posted announcements appear here." />
          ) : (
            <ul className="divide-y divide-line-2">
              {list.map((a) => (
                <li key={a.id} className="flex gap-3 px-5 py-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <b className="text-ink">{a.title}</b>
                      {a.pinned && <StatusPill tone="info"><Pin className="size-3" /> Pinned</StatusPill>}
                      {a.priority !== "normal" && <StatusPill tone={a.priority === "urgent" ? "bad" : "warn"}>{a.priority}</StatusPill>}
                    </div>
                    <p className="mt-1 text-sm text-ink-2">{a.body}</p>
                    <p className="mt-1 text-xs text-ink-3">{shortDate(a.publishedAt)} · {a.category} · {AUDIENCE[a.audience]}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button variant="ghost" size="icon-sm" onClick={() => pin(a.id, !a.pinned)} aria-label={a.pinned ? "Unpin" : "Pin"} disabled={pending}>{a.pinned ? <PinOff /> : <Pin />}</Button>
                    <Button variant="ghost" size="icon-sm" onClick={() => remove(a.id)} aria-label="Delete" disabled={pending}><Trash2 /></Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
