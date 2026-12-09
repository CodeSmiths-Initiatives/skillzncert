"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Banknote, Building2, Check, CheckCircle2, CreditCard, FileText, Search } from "lucide-react";
import { getAllEnrollments } from "@/actions/enrollment/get-all-enrollments.actions";
import { getManualPaymentContextAction, recordManualPaymentAction } from "@/actions/payment/manual-payment.actions";
import { FormAlert } from "@/components/form/FormAlert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useDebounce } from "@/lib/hooks/useDebounce";
import {
  CHANNEL_REF_MAX,
  CHANNEL_REF_MIN,
  CHANNEL_REF_PATTERN,
  MANUAL_METHODS,
  NOTE_MAX,
  planOptions,
  quoteDues,
  quoteNewPlan,
  type ManualMethod,
  type ManualPaymentContext,
  type ManualPaymentReceipt,
} from "@/lib/payments/manual-payment";
import type { PlanCategory, PlanTier } from "@/lib/plan-intent";
import type { EnrolleeData } from "@/lib/services/enrollment.service";
import { nairaFromKobo, shortDate } from "@/lib/student/format";
import { cn } from "@/lib/utils";

const METHOD_ICONS = { Cash: Banknote, "Bank transfer": Building2, POS: CreditCard, Cheque: FileText } as const;
const PLANS = planOptions();

/** Radio styled as a selectable card (keyboard and screen-reader friendly). */
function Choice({ name, checked, onChange, className, children }: { name: string; checked: boolean; onChange: () => void; className?: string; children: React.ReactNode }) {
  return (
    <label
      className={cn(
        "relative flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-line bg-surface px-3 py-2.5 text-sm text-ink-2 transition-colors hover:border-brand/50",
        "has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:checked]:text-ink has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-brand/20",
        className
      )}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      {children}
    </label>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="mt-4 min-w-0 first:mt-0">
      <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-3">{title}</legend>
      {children}
    </fieldset>
  );
}

function newToken() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/* ---------- Student picker (when opened from Payments) ---------- */

function StudentPicker({ onPick }: { onPick: (documentId: string) => void }) {
  const [q, setQ] = useState("");
  const search = useDebounce(q.trim(), 300);
  const [list, setList] = useState<EnrolleeData[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getAllEnrollments({ search, pageSize: 8, page: 1 }).then((r) => {
      if (!live) return;
      if (!r.success) {
        setError(r.message);
        setList([]);
      } else {
        setError(null);
        setList(r.data);
      }
    });
    return () => {
      live = false;
    };
  }, [search]);

  return (
    <div className="pb-2">
      <label className="relative block">
        <span className="sr-only">Search students</span>
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-3" />
        <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or phone…" className="pl-10" autoComplete="off" />
      </label>
      {error && <div className="mt-3"><FormAlert>{error}</FormAlert></div>}
      <ul className="mt-3 flex flex-col gap-1.5" aria-live="polite">
        {list === null ? (
          <li className="px-1 py-3 text-sm text-ink-3">Loading students…</li>
        ) : list.length === 0 ? (
          <li className="px-1 py-3 text-sm text-ink-3">{search ? "No students match." : "No students yet."}</li>
        ) : (
          list.map((e) => (
            <li key={e.documentId}>
              <button
                type="button"
                onClick={() => onPick(e.documentId)}
                className="flex min-h-11 w-full min-w-0 items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-2.5 text-left hover:border-brand/50 hover:bg-hover"
              >
                <span className="min-w-0">
                  <b className="block truncate text-sm text-ink">{[e.firstName, e.lastName].filter(Boolean).join(" ") || e.email}</b>
                  <span className="block truncate text-xs text-ink-3">{e.email || e.phoneNumber}</span>
                </span>
                <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold", e.isPaymentDone ? "bg-brand-soft text-brand-ink" : "bg-warn-soft text-warn")}>
                  {e.isPaymentDone ? "Paid" : "Unpaid"}
                </span>
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}

/* ---------- The form ---------- */

function PaymentForm({ ctx, onSaved, onCancel, onChangeStudent }: { ctx: ManualPaymentContext; onSaved: (r: ManualPaymentReceipt) => void; onCancel: () => void; onChangeStudent?: () => void }) {
  const [category, setCategory] = useState<PlanCategory>(ctx.defaultCategory);
  const [tier, setTier] = useState<PlanTier>("silver");
  const [full, setFull] = useState(false);
  const [count, setCount] = useState(1);
  const [method, setMethod] = useState<ManualMethod>("Cash");
  const [channelRef, setChannelRef] = useState("");
  const [date, setDate] = useState(ctx.today);
  const [note, setNote] = useState("");
  const [error, setError] = useState<{ field?: "ref" | "date"; message: string } | null>(null);
  const [pending, start] = useTransition();
  const token = useRef(newToken());
  const refInput = useRef<HTMLInputElement>(null);
  const dateInput = useRef<HTMLInputElement>(null);

  const info = MANUAL_METHODS.find((m) => m.value === method)!;
  const tiers = PLANS.find((p) => p.category === category)?.tiers ?? [];
  const tierInfo = tiers.find((t) => t.tier === tier);

  // Payments need the student's portal account (its email and user id)
  const blocked = !ctx.email && ctx.mode !== "done";
  const quote = useMemo(
    () => (blocked ? null : ctx.mode === "new" ? quoteNewPlan(category, tier, full) : ctx.mode === "instalments" ? quoteDues(ctx.dues, count) : null),
    [ctx, blocked, category, tier, full, count]
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quote) return;
    const ref = channelRef.trim();
    if (info.refRequired && ref.length < CHANNEL_REF_MIN) {
      setError({ field: "ref", message: `Enter the ${info.refNoun} so the payment can be traced.` });
      return refInput.current?.focus();
    }
    if (ref && (ref.length < CHANNEL_REF_MIN || !CHANNEL_REF_PATTERN.test(ref))) {
      setError({ field: "ref", message: `The ${info.refNoun} can use letters, numbers, spaces and - / . _ # (at least ${CHANNEL_REF_MIN} characters).` });
      return refInput.current?.focus();
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError({ field: "date", message: "Choose the date the money was received." });
      return dateInput.current?.focus();
    }
    if (date > ctx.today) {
      setError({ field: "date", message: "The date received can't be in the future." });
      return dateInput.current?.focus();
    }
    setError(null);
    start(async () => {
      const r = await recordManualPaymentAction({
        enrollmentDocumentId: ctx.enrollmentDocumentId,
        submitToken: token.current,
        kind: ctx.mode === "new" ? "new" : "instalments",
        category,
        tier,
        full,
        dueDocumentIds: ctx.mode === "instalments" ? ctx.dues.slice(0, count).map((d) => d.documentId) : undefined,
        method,
        channelReference: ref,
        receivedOn: date,
        note,
      });
      if (!r.ok) {
        token.current = newToken();
        return setError({ message: r.message });
      }
      onSaved(r.data);
    });
  };

  return (
    <form onSubmit={submit} noValidate className="pb-1">
      <div className="mb-4 flex min-w-0 items-center justify-between gap-3 rounded-xl bg-surface-2 px-3.5 py-2.5">
        <span className="min-w-0">
          <b className="block text-sm text-ink [overflow-wrap:anywhere]">{ctx.name}</b>
          <span className="block truncate text-xs text-ink-3">{ctx.email || "No portal account"}{ctx.batchName ? ` · ${ctx.batchName}` : ""}</span>
        </span>
        {onChangeStudent && (
          <Button type="button" variant="ghost" size="sm" onClick={onChangeStudent}>Change</Button>
        )}
      </div>

      {blocked && <FormAlert>This student has no portal account, so a payment can&apos;t be recorded for them yet.</FormAlert>}

      {ctx.mode === "done" && (
        <div role="status" className="flex items-start gap-2.5 rounded-xl bg-brand-soft px-3.5 py-3 text-sm text-brand-ink">
          <CheckCircle2 aria-hidden className="mt-px size-4 shrink-0" />
          <span>
            <b className="block">{ctx.name} has paid in full</b>
            {ctx.planName ? `${ctx.planName} · ` : ""}
            {ctx.totalInstallments > 1 ? `all ${ctx.totalInstallments} instalments received.` : "payment received."} There is nothing left to record.
          </span>
        </div>
      )}

      {ctx.mode === "new" && !blocked && (
        <>
          <Section title="Category">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {PLANS.map((p) => (
                <Choice key={p.category} name="rp-category" checked={category === p.category} onChange={() => setCategory(p.category)} className="justify-center text-center font-semibold">
                  {p.categoryLabel}
                </Choice>
              ))}
            </div>
          </Section>
          <Section title="Plan">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {tiers.map((t) => (
                <Choice key={t.tier} name="rp-tier" checked={tier === t.tier} onChange={() => { setTier(t.tier); setFull(false); }} className="flex-col items-start gap-0.5">
                  <b className="text-ink">{t.name.replace(/ Plan.*$/, "")}</b>
                  <span className="text-sm font-bold text-ink">{nairaFromKobo(t.instalmentKobo)}</span>
                  <span className="text-xs text-ink-2">{t.parts > 1 ? `× ${t.parts} instalments` : "One-time payment"}</span>
                </Choice>
              ))}
            </div>
            {tierInfo && tierInfo.parts > 1 && (
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Choice name="rp-full" checked={!full} onChange={() => setFull(false)}>First instalment · {nairaFromKobo(tierInfo.instalmentKobo)}</Choice>
                <Choice name="rp-full" checked={full} onChange={() => setFull(true)}>Pay in full · {nairaFromKobo(tierInfo.instalmentKobo * tierInfo.parts)}</Choice>
              </div>
            )}
          </Section>
        </>
      )}

      {ctx.mode === "instalments" && !blocked && (
        <Section title="What is this payment for?">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
            <b className="text-ink">{ctx.planName}</b>
            <span className="flex items-center gap-1.5 text-xs text-ink-3">
              <span aria-hidden className="flex gap-1">
                {Array.from({ length: ctx.totalInstallments }, (_, i) => (
                  <i key={i} className={cn("block h-1.5 w-4 rounded-full", i < ctx.paidInstalments ? "bg-brand" : "bg-line")} />
                ))}
              </span>
              {ctx.paidInstalments} of {ctx.totalInstallments} paid
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {[1, ctx.dues.length].filter((n, i, a) => a.indexOf(n) === i).map((n) => {
              const q = quoteDues(ctx.dues, n)!;
              const next = ctx.dues[0];
              return (
                <Choice key={n} name="rp-count" checked={count === n} onChange={() => setCount(n)} className="flex-col items-start gap-0.5">
                  <b className="text-ink">{n === 1 ? "Next instalment" : "Clear balance"}</b>
                  <span className="text-xs text-ink-2">
                    {n === 1 ? (
                      <>
                        {q.label}
                        {next.overdue ? <span className="font-semibold text-accent-red"> · overdue since {shortDate(next.dueDate)}</span> : ` · due ${shortDate(next.dueDate)}`}
                      </>
                    ) : (
                      `All ${n} remaining instalments`
                    )}
                  </span>
                  <span className="text-sm font-bold text-ink">{nairaFromKobo(q.amountKobo)}</span>
                </Choice>
              );
            })}
          </div>
        </Section>
      )}

      {quote && (
        <>
          <Section title="Payment details">
            <div role="radiogroup" aria-label="Method" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {MANUAL_METHODS.map((m) => {
                const Icon = METHOD_ICONS[m.value];
                return (
                  <Choice key={m.value} name="rp-method" checked={method === m.value} onChange={() => { setMethod(m.value); if (error?.field === "ref") setError(null); }} className="justify-center font-semibold">
                    <Icon aria-hidden className="size-4 shrink-0" />
                    {m.value}
                  </Choice>
                );
              })}
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold text-ink-2">
                <span>
                  {info.refLabel} {!info.refRequired && <span className="font-normal text-ink-3">(optional)</span>}
                </span>
                <Input
                  ref={refInput}
                  value={channelRef}
                  onChange={(e) => { setChannelRef(e.target.value); if (error?.field === "ref") setError(null); }}
                  placeholder={info.placeholder}
                  maxLength={CHANNEL_REF_MAX}
                  autoComplete="off"
                  aria-invalid={error?.field === "ref" || undefined}
                />
              </label>
              <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold text-ink-2">
                Date received
                <Input
                  ref={dateInput}
                  type="date"
                  value={date}
                  max={ctx.today}
                  onChange={(e) => { setDate(e.target.value); if (error?.field === "date") setError(null); }}
                  aria-invalid={error?.field === "date" || undefined}
                />
              </label>
              <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold text-ink-2 sm:col-span-2">
                <span>Note <span className="font-normal text-ink-3">(optional)</span></span>
                <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Paid at the front desk" maxLength={NOTE_MAX} autoComplete="off" />
              </label>
            </div>
          </Section>

          <dl className="mt-4 rounded-xl border border-line text-sm">
            <div className="flex justify-between gap-3 px-3.5 py-2.5">
              <dt className="min-w-0 text-ink-2">{quote.planName} · {quote.label}</dt>
              <dd className="shrink-0 font-semibold text-ink">{nairaFromKobo(quote.amountKobo)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-line-2 px-3.5 py-2.5">
              <dt className="text-ink-2">Processing fee{quote.instalments > 1 ? ` (${quote.instalments} × ${nairaFromKobo(quote.feeKobo / quote.instalments)})` : ""}</dt>
              <dd className="shrink-0 font-semibold text-ink">{nairaFromKobo(quote.feeKobo)}</dd>
            </div>
            <div className="flex justify-between gap-3 rounded-b-xl border-t border-line bg-surface-2 px-3.5 py-3">
              <dt className="font-bold text-ink">Total received</dt>
              <dd className="shrink-0 text-base font-bold text-ink">{nairaFromKobo(quote.totalKobo)}</dd>
            </div>
          </dl>
        </>
      )}

      {error && <div className="mt-4"><FormAlert>{error.message}</FormAlert></div>}

      <div className="mt-5 flex flex-wrap-reverse justify-end gap-2 max-sm:[&>*]:flex-1">
        <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
          {quote ? "Cancel" : "Close"}
        </Button>
        {quote && (
          <Button type="submit" loading={pending}>
            {!pending && <Check />} Record {nairaFromKobo(quote.totalKobo)}
          </Button>
        )}
      </div>
    </form>
  );
}

/* ---------- Modal ---------- */

type Loaded = { target: string; ctx?: ManualPaymentContext; error?: string };

export function RecordPaymentBody({ fixedTarget, onClose, onSaved }: { fixedTarget: string | null; onClose: () => void; onSaved: (r: ManualPaymentReceipt) => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const target = fixedTarget || picked;
  const current = loaded && loaded.target === target ? loaded : null;

  useEffect(() => {
    if (!target) return;
    let live = true;
    getManualPaymentContextAction(target).then((r) => {
      if (live) setLoaded(r.ok ? { target, ctx: r.data } : { target, error: r.message });
    });
    return () => {
      live = false;
    };
  }, [target]);

  if (!target) return <StudentPicker onPick={setPicked} />;
  if (current?.error) {
    return (
      <div className="flex flex-col gap-3 pb-2">
        <FormAlert>{current.error}</FormAlert>
        <div className="flex justify-end gap-2">
          {!fixedTarget && <Button variant="outline" onClick={() => setPicked(null)}>Choose another student</Button>}
          <Button variant="outline" onClick={onClose}>Close</Button>
        </div>
      </div>
    );
  }
  if (!current?.ctx) return <p className="py-6 text-center text-sm text-ink-3">Loading payment details…</p>;
  return (
    <PaymentForm
      key={current.ctx.enrollmentDocumentId}
      ctx={current.ctx}
      onSaved={onSaved}
      onCancel={onClose}
      onChangeStudent={fixedTarget ? undefined : () => setPicked(null)}
    />
  );
}

/**
 * Record a payment made outside Paystack. With `enrollmentDocumentId` it opens on that student;
 * without it the admin picks one first. Closing unmounts the body, so it always reopens fresh.
 */
export function RecordPayment({
  open,
  enrollmentDocumentId,
  onClose,
  onSaved,
}: {
  open: boolean;
  enrollmentDocumentId?: string | null;
  onClose: () => void;
  onSaved: (r: ManualPaymentReceipt) => void;
}) {
  return (
    <Modal isOpen={open} onClose={onClose} title="Record payment" size="md">
      <RecordPaymentBody fixedTarget={enrollmentDocumentId || null} onClose={onClose} onSaved={onSaved} />
    </Modal>
  );
}
