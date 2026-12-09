"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, RotateCcw, Save, X } from "lucide-react";
import {
  adminGetHybridPlanAction,
  adminListBatchRequestsAction,
  adminSaveHybridPlanAction,
  adminSetBatchRequestAction,
} from "@/actions/admin/admin-mock.actions";
import { EmptyState, LoadingBlock, MockBadge, PageHeader, Panel, StatusPill } from "@/components/dashboard/ui";
import { FormAlert } from "@/components/form/FormAlert";
import { useToast } from "@/components/toast/ToastContext";
import { Button } from "@/components/ui/button";
import { NEW_FEATURES_ENABLED } from "@/lib/config/features";
import { useWeeklySchedule } from "@/lib/hooks/useWeeklySchedule";
import { shortDate } from "@/lib/student/format";
import type { WeekDay } from "@/lib/types/application.types";
import type { BatchChangeRequest, DayMode, HybridPlan } from "@/lib/types/schedule-request.types";
import { BATCH_LABELS, DAY_LABELS, DEFAULT_BATCH_SCHEDULES, type BatchType, type DaySchedule, type TimeSlot } from "@/lib/types/schedule.types";
import { cn } from "@/lib/utils";
import { IndividualSchedules } from "./IndividualSchedules";

const BATCHES: BatchType[] = ["morning", "noon", "evening"];
const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = [0, 15, 30, 45];

function TimePicker({ value, onChange, label, disabled }: { value: TimeSlot | null; onChange: (t: TimeSlot) => void; label: string; disabled?: boolean }) {
  const t = value ?? { hour: 9, minute: 0, period: "AM" as const };
  const cls = "h-9 rounded-[10px] border border-line bg-surface px-2 text-sm text-ink disabled:opacity-50 pointer-coarse:h-11 pointer-coarse:text-base";
  return (
    <span className="inline-flex items-center gap-1" role="group" aria-label={label}>
      <select aria-label={`${label} hour`} className={cls} disabled={disabled} value={t.hour} onChange={(e) => onChange({ ...t, hour: Number(e.target.value) })}>
        {HOURS.map((h) => <option key={h} value={h}>{h}</option>)}
      </select>
      <span className="text-ink-3">:</span>
      <select aria-label={`${label} minute`} className={cls} disabled={disabled} value={t.minute} onChange={(e) => onChange({ ...t, minute: Number(e.target.value) })}>
        {MINUTES.map((m) => <option key={m} value={m}>{String(m).padStart(2, "0")}</option>)}
      </select>
      <select aria-label={`${label} AM or PM`} className={cls} disabled={disabled} value={t.period} onChange={(e) => onChange({ ...t, period: e.target.value as "AM" | "PM" })}>
        <option>AM</option>
        <option>PM</option>
      </select>
    </span>
  );
}

export function AdminSchedule() {
  const { showToast } = useToast();
  const [batch, setBatch] = useState<BatchType>("morning");
  const w = useWeeklySchedule({
    batchName: batch,
    initialSchedule: DEFAULT_BATCH_SCHEDULES[batch],
    onSuccess: (message) => showToast({ type: "success", title: "Schedule saved", description: message }),
    onError: (message) => showToast({ type: "error", title: "Couldn't save", description: message }),
  });

  const switchBatch = (b: BatchType) => {
    if (b === batch) return;
    // Same behaviour as before: confirm before discarding unsaved changes
    if (w.hasChanges && !window.confirm("You have unsaved changes. Switching batches will discard them. Continue?")) return;
    setBatch(b);
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Batch schedule" sub="Weekly class times for each batch. Students see these on their Class schedule page." />

      <Panel
        title={
          <div role="tablist" aria-label="Batch" className="flex gap-1 rounded-[11px] bg-line-2 p-1">
            {BATCHES.map((b) => (
              <button key={b} role="tab" aria-selected={batch === b} onClick={() => switchBatch(b)} disabled={w.isPending}
                className={cn("rounded-lg px-3 py-1.5 text-sm font-semibold transition pointer-coarse:min-h-11", batch === b ? "bg-surface text-brand-ink shadow-sm" : "text-ink-2 hover:text-ink")}>
                {BATCH_LABELS[b]}
              </button>
            ))}
          </div>
        }
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={w.resetSchedule} disabled={!w.hasChanges || w.isPending}><RotateCcw /> Reset</Button>
            <Button size="sm" onClick={w.handleSave} disabled={!w.canSubmit} loading={w.isPending}>{!w.isPending && <Save />} Save {BATCH_LABELS[batch]}</Button>
          </div>
        }
        bodyClassName="p-0"
      >
        {w.isLoading ? (
          <LoadingBlock label="Loading timetable…" />
        ) : (
          <ul className="divide-y divide-line-2">
            {w.schedule.map((day: DaySchedule) => (
              <li key={day.day} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="w-28 font-semibold text-ink">{DAY_LABELS[day.day]}</span>
                <label className="flex items-center gap-2 text-sm text-ink-2">
                  <input type="checkbox" checked={day.isHoliday} onChange={() => w.toggleHoliday(day.day)} disabled={w.isPending} className="size-4 accent-[var(--brand)]" />
                  No class
                </label>
                {!day.isHoliday && (
                  <span className="flex flex-wrap items-center gap-2 text-sm text-ink-3">
                    <TimePicker label={`${DAY_LABELS[day.day]} start`} value={day.startTime} disabled={w.isPending} onChange={(t) => w.updateDay({ ...day, startTime: t })} />
                    to
                    <TimePicker label={`${DAY_LABELS[day.day]} end`} value={day.endTime} disabled={w.isPending} onChange={(t) => w.updateDay({ ...day, endTime: t })} />
                  </span>
                )}
                {w.errors[day.day] && <span role="alert" className="w-full text-xs font-medium text-accent-red">{w.errors[day.day]}</span>}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {NEW_FEATURES_ENABLED && <IndividualSchedules />}

      {NEW_FEATURES_ENABLED && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-2">
          <BatchRequests />
          <HybridPlanEditor />
        </div>
      )}
    </div>
  );
}

/* ---------- Flag only (mock, shared with students) ---------- */
function BatchRequests() {
  const [rows, setRows] = useState<(BatchChangeRequest & { userId: number })[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    void adminListBatchRequestsAction().then((r) => (r.ok ? setRows(r.data) : setError(r.message)));
  }, []);

  const decide = (r: BatchChangeRequest & { userId: number }, status: "approved" | "declined") =>
    start(async () => {
      const res = await adminSetBatchRequestAction({ userId: r.userId, requestId: r.id, status });
      if (!res.ok) return setError(res.message);
      setRows((x) => x?.map((y) => (y.id === r.id ? { ...y, status } : y)) ?? x);
    });

  return (
    <Panel title={<span className="flex items-center gap-2">Batch change requests <MockBadge /></span>} bodyClassName="p-0">
      {error && <div className="p-4"><FormAlert>{error}</FormAlert></div>}
      {!rows ? <LoadingBlock /> : rows.length === 0 ? (
        <EmptyState icon={Check} title="No requests" text="Students' requests to change class time appear here." />
      ) : (
        <ul className="divide-y divide-line-2">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
              <div className="min-w-0 flex-1">
                <b className="text-ink">{r.studentName ?? `Student #${r.userId}`}</b>
                <p className="text-xs text-ink-3">To {BATCH_LABELS[r.toTimeBatch]} · {shortDate(r.createdAt)} · “{r.reason}”</p>
              </div>
              {r.status === "pending" ? (
                <>
                  <Button size="sm" onClick={() => decide(r, "approved")} disabled={pending}><Check /> Approve</Button>
                  <Button size="sm" variant="outline" onClick={() => decide(r, "declined")} disabled={pending}><X /> Decline</Button>
                </>
              ) : (
                <StatusPill tone={r.status === "approved" ? "ok" : "bad"}>{r.status}</StatusPill>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

const DAYS: WeekDay[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function HybridPlanEditor() {
  const [plan, setPlan] = useState<HybridPlan | null>(null);
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    void adminGetHybridPlanAction().then((r) => (r.ok ? setPlan(r.data) : setMsg({ tone: "error", text: r.message })));
  }, []);

  const toggle = (b: BatchType, d: WeekDay) =>
    setPlan((p) => {
      if (!p) return p;
      const cur: DayMode = p[b][d] ?? "online";
      return { ...p, [b]: { ...p[b], [d]: cur === "online" ? "physical" : "online" } };
    });

  const save = () =>
    start(async () => {
      if (!plan) return;
      const r = await adminSaveHybridPlanAction(plan);
      setMsg(r.ok ? { tone: "success", text: "Hybrid plan saved. Students on hybrid see it on their schedule." } : { tone: "error", text: r.message });
    });

  return (
    <Panel title={<span className="flex items-center gap-2">Hybrid days <MockBadge /></span>} action={<Button size="sm" onClick={save} loading={pending} disabled={!plan}>Save</Button>}>
      {msg && <div className="mb-3"><FormAlert tone={msg.tone}>{msg.text}</FormAlert></div>}
      {!plan ? <LoadingBlock /> : (
        <div className="relative overflow-x-auto overscroll-x-contain">
          <table className="w-full text-sm [&_td:first-child]:sticky [&_td:first-child]:left-0 [&_td:first-child]:z-[1] [&_td:first-child]:bg-surface [&_td:first-child]:shadow-[8px_0_12px_-10px_rgba(15,23,42,.3)] [&_th:first-child]:sticky [&_th:first-child]:left-0 [&_th:first-child]:z-[1] [&_th:first-child]:bg-surface max-sm:[&_td:first-child]:max-w-[44vw] max-sm:[&_td:first-child]:[overflow-wrap:anywhere]">
            <thead><tr className="text-left text-xs text-ink-3"><th className="py-1.5">Batch</th>{DAYS.map((d) => <th key={d} className="py-1.5 text-center">{d}</th>)}</tr></thead>
            <tbody>
              {BATCHES.map((b) => (
                <tr key={b}>
                  <td className="py-1.5 font-semibold text-ink">{BATCH_LABELS[b]}</td>
                  {DAYS.map((d) => {
                    const physical = plan[b][d] === "physical";
                    return (
                      <td key={d} className="py-1.5 text-center">
                        <button type="button" onClick={() => toggle(b, d)} aria-pressed={physical} aria-label={`${BATCH_LABELS[b]} ${d}: ${physical ? "in person" : "online"}`}
                          className={cn("h-8 w-14 rounded-lg border text-xs font-semibold pointer-coarse:h-11 pointer-coarse:w-16", physical ? "border-brand bg-brand text-white" : "border-line text-ink-2")}>
                          {physical ? "In person" : "Online"}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
