"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { Check, Clock, Layers, Pencil, Plus, Search, Trash2, Users, X } from "lucide-react";
import {
  adminListIndividualSchedulesAction,
  adminRemoveIndividualScheduleAction,
  adminSaveIndividualSchedulesAction,
  type BatchOption,
  type SaveTarget,
} from "@/actions/admin/individual-schedule.actions";
import { getAllEnrollments } from "@/actions/enrollment/get-all-enrollments.actions";
import { EmptyState, LoadingBlock, MockBadge, Panel, SectionError, StatusPill } from "@/components/dashboard/ui";
import { FormAlert } from "@/components/form/FormAlert";
import { Button } from "@/components/ui/button";
import { fieldBase, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { useDebounce } from "@/lib/hooks/useDebounce";
import {
  MODE_LABELS,
  REASON_MAX,
  daysFromTimetable,
  individualStatus,
  individualSummary,
  lagosToday,
  validateIndividual,
  type ClassModeKind,
  type IndividualSchedule,
  type PersonalDay,
} from "@/lib/schedule/individual";
import type { EnrolleeData } from "@/lib/services/enrollment.service";
import { BATCH_LABELS, DAY_LABELS, type BatchType, type DaySchedule } from "@/lib/types/schedule.types";
import { cn } from "@/lib/utils";
import { useTimetables } from "@/features/student/useStudentBasics";

const TONE = { active: "ok", upcoming: "info", ended: "neutral" } as const;
const ctl = cn(fieldBase, "h-10 px-2.5 pointer-coarse:h-11");

function DayStrip({ days }: { days: PersonalDay[] }) {
  return (
    <span className="flex gap-1" aria-hidden>
      {days.map((d) => (
        <i key={d.day} className={cn("grid size-6 place-items-center rounded-md text-[11px] font-bold not-italic", d.off ? "bg-line-2 text-ink-3" : "bg-brand text-white")}>
          {DAY_LABELS[d.day][0]}
        </i>
      ))}
    </span>
  );
}

/* ---------- Editor ---------- */

type Editing = { kind: "new" } | { kind: "edit"; schedule: IndividualSchedule };

function StudentPicker({ selected, onToggle, existing }: { selected: Map<string, string>; onToggle: (e: EnrolleeData) => void; existing: Set<number> }) {
  const [q, setQ] = useState("");
  const search = useDebounce(q.trim(), 300);
  const [list, setList] = useState<EnrolleeData[] | null>(null);
  useEffect(() => {
    let live = true;
    getAllEnrollments({ search, pageSize: 8, paymentStatus: "all" }).then((r) => live && setList(r.success ? r.data : []));
    return () => {
      live = false;
    };
  }, [search]);
  return (
    <div className="rounded-xl border border-line">
      <label className="relative block border-b border-line">
        <span className="sr-only">Search students</span>
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-3" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or phone…" className="h-11 w-full rounded-t-xl bg-transparent pr-3 pl-10 text-[15px] text-ink outline-none max-sm:text-base pointer-coarse:text-base" />
      </label>
      <ul className="max-h-56 overflow-y-auto p-1.5">
        {list === null ? (
          <li className="p-3 text-sm text-ink-3">Loading students…</li>
        ) : list.length === 0 ? (
          <li className="p-3 text-sm text-ink-3">No students match.</li>
        ) : (
          list.map((e) => {
            const on = selected.has(e.documentId);
            const name = [e.firstName, e.lastName].filter(Boolean).join(" ") || e.email || "Student";
            return (
              <li key={e.documentId}>
                <label className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2.5 py-1.5", on ? "bg-brand-soft" : "hover:bg-hover")}>
                  <input type="checkbox" checked={on} onChange={() => onToggle(e)} className="size-5 shrink-0 accent-[var(--brand)]" />
                  <span className="min-w-0">
                    <b className="block truncate text-sm text-ink">{name}</b>
                    <span className="block truncate text-xs text-ink-2">
                      {e.batchName ?? "No batch"}
                      {e.user?.id && existing.has(e.user.id) ? " · has a personal schedule" : ""}
                      {!e.user?.id ? " · no portal account" : ""}
                    </span>
                  </span>
                </label>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}

function ScheduleEditor({
  editing,
  batches,
  schedules,
  timetables,
  onClose,
  onSaved,
}: {
  editing: Editing;
  batches: BatchOption[];
  schedules: IndividualSchedule[];
  timetables: Partial<Record<BatchType, DaySchedule[]>>;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const ex = editing.kind === "edit" ? editing.schedule : null;
  const [who, setWho] = useState<"students" | "batch">("students");
  const [picked, setPicked] = useState<Map<string, string>>(new Map());
  const [batch, setBatch] = useState(batches[0]?.batchName ?? "");
  const [skip, setSkip] = useState(true);
  const [base, setBase] = useState<BatchType | "">(ex?.baseTimetable ?? "morning");
  const [days, setDays] = useState<PersonalDay[]>(() => ex?.days ?? daysFromTimetable(timetables.morning));
  const [from, setFrom] = useState(ex?.from ?? lagosToday());
  const [until, setUntil] = useState(ex?.until ?? "");
  const [reason, setReason] = useState(ex?.reason ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const existing = useMemo(() => new Set(schedules.map((s) => s.userId)), [schedules]);
  const inBatchWithSchedule = schedules.filter((s) => s.batchName === batch).length;
  const batchSize = batches.find((b) => b.batchName === batch)?.students ?? 0;
  const count = ex ? 1 : who === "students" ? picked.size : Math.max(0, batchSize - (skip ? inBatchWithSchedule : 0));

  const setDay = (i: number, patch: Partial<PersonalDay>) => {
    setDays((d) => d.map((x, k) => (k === i ? { ...x, ...patch } : x)));
    setError(null);
  };
  const copyFrom = (b: BatchType | "") => {
    setBase(b);
    if (b) setDays((cur) => daysFromTimetable(timetables[b], (cur.find((d) => !d.off)?.mode ?? "online") as ClassModeKind));
  };

  const save = () => {
    const input = { days, from: from || null, until: until || null, reason, baseTimetable: base || null };
    const invalid = validateIndividual(input);
    if (invalid) return setError(invalid);
    let target: SaveTarget;
    if (ex) target = { kind: "students", enrollmentDocumentIds: [ex.enrollmentDocumentId] };
    else if (who === "students") {
      if (!picked.size) return setError("Choose at least one student.");
      target = { kind: "students", enrollmentDocumentIds: [...picked.keys()] };
    } else {
      if (!batch) return setError("Choose a batch.");
      target = { kind: "batch", batchName: batch, skipExisting: skip };
    }
    start(async () => {
      const r = await adminSaveIndividualSchedulesAction(target, input);
      if (!r.ok) return setError(r.message);
      const { saved, skippedExisting, skippedNoAccount, names } = r.data;
      const who = saved === 1 ? names[0] : `${saved} students`;
      const extra = [skippedExisting && `${skippedExisting} already had one and were skipped`, skippedNoAccount && `${skippedNoAccount} without a portal account were skipped`].filter(Boolean).join("; ");
      onSaved(`Personal schedule saved for ${who}.${extra ? ` ${extra[0].toUpperCase()}${extra.slice(1)}.` : ""}`);
    });
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="pb-1"
    >
      {ex ? (
        <p className="mb-4 rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm">
          <b className="block text-ink [overflow-wrap:anywhere]">{ex.studentName}</b>
          <span className="text-ink-2">{ex.email}{ex.batchName ? ` · ${ex.batchName}` : ""}</span>
        </p>
      ) : (
        <fieldset className="mb-4 min-w-0">
          <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-3">Who is this schedule for?</legend>
          <div role="radiogroup" className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1">
            {([["students", "Pick students", Users], ["batch", "Whole batch", Layers]] as const).map(([k, label, Icon]) => (
              <label key={k} className={cn("flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] text-sm font-bold has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-brand/20", who === k ? "bg-surface text-ink shadow-sm" : "text-ink-2")}>
                <input type="radio" name="iv-who" className="sr-only" checked={who === k} onChange={() => { setWho(k); setError(null); }} />
                <Icon aria-hidden className="size-4" /> {label}
              </label>
            ))}
          </div>
          {who === "students" ? (
            <>
              <StudentPicker
                existing={existing}
                selected={picked}
                onToggle={(e) =>
                  setPicked((m) => {
                    const n = new Map(m);
                    if (n.has(e.documentId)) n.delete(e.documentId);
                    else n.set(e.documentId, [e.firstName, e.lastName].filter(Boolean).join(" ") || "Student");
                    return n;
                  })
                }
              />
              {picked.size > 0 && (
                <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Selected students">
                  {[...picked].map(([id, name]) => (
                    <li key={id}>
                      <button type="button" onClick={() => setPicked((m) => { const n = new Map(m); n.delete(id); return n; })} className="flex min-h-9 items-center gap-1 rounded-full bg-brand-soft py-1 pr-2 pl-3 text-xs font-semibold text-brand-ink pointer-coarse:min-h-11" aria-label={`Remove ${name}`}>
                        {name} <X aria-hidden className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : batches.length === 0 ? (
            <p className="text-sm text-ink-2">No batches have students yet.</p>
          ) : (
            <>
              <Select value={batch} onChange={(e) => setBatch(e.target.value)} aria-label="Batch">
                {batches.map((b) => (
                  <option key={b.batchName} value={b.batchName}>
                    {b.batchName} · {b.students} student{b.students === 1 ? "" : "s"}
                  </option>
                ))}
              </Select>
              {inBatchWithSchedule > 0 && (
                <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink-2">
                  <input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} className="size-5 accent-[var(--brand)]" />
                  Skip the {inBatchWithSchedule} student{inBatchWithSchedule === 1 ? "" : "s"} who already have a personal schedule
                </label>
              )}
            </>
          )}
        </fieldset>
      )}

      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wide text-ink-3">Class days and times</h3>
        <label className="flex items-center gap-2 text-sm text-ink-2">
          Start from
          <select value={base} onChange={(e) => copyFrom(e.target.value as BatchType | "")} className={cn(ctl, "w-auto pr-8 select-chevron appearance-none")}>
            <option value="">Custom</option>
            {(["morning", "noon", "evening"] as BatchType[]).map((b) => (
              <option key={b} value={b}>{BATCH_LABELS[b]}</option>
            ))}
          </select>
        </label>
      </div>
      <ul className="divide-y divide-line-2 rounded-xl border border-line">
        {days.map((d, i) => (
          <li key={d.day} className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5", d.off && "bg-surface-2")}>
            <label className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 text-sm font-semibold text-ink sm:w-32">
              <input type="checkbox" role="switch" aria-checked={!d.off} checked={!d.off} onChange={(e) => setDay(i, { off: !e.target.checked })} className="size-5 accent-[var(--brand)]" />
              {DAY_LABELS[d.day]}
            </label>
            {d.off ? (
              <span className="text-sm text-ink-2">No class</span>
            ) : (
              <span className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:flex sm:w-auto sm:flex-1 sm:flex-wrap">
                <input type="time" step={900} value={d.start} onChange={(e) => setDay(i, { start: e.target.value })} aria-label={`${DAY_LABELS[d.day]} start`} className={cn(ctl, "w-full sm:w-[7.5rem]")} />
                <span className="text-ink-3" aria-hidden>to</span>
                <input type="time" step={900} value={d.end} onChange={(e) => setDay(i, { end: e.target.value })} aria-label={`${DAY_LABELS[d.day]} end`} className={cn(ctl, "w-full sm:w-[7.5rem]")} />
                <select value={d.mode} onChange={(e) => setDay(i, { mode: e.target.value as ClassModeKind })} aria-label={`${DAY_LABELS[d.day]}: online or in person`} className={cn(ctl, "col-span-3 w-full pr-8 select-chevron appearance-none sm:w-auto")}>
                  {(Object.keys(MODE_LABELS) as ClassModeKind[]).map((m) => (
                    <option key={m} value={m}>{MODE_LABELS[m]}</option>
                  ))}
                </select>
              </span>
            )}
          </li>
        ))}
      </ul>

      <h3 className="mt-4 mb-2 text-xs font-bold uppercase tracking-wide text-ink-3">Period</h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold text-ink-2">
          Starts
          <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setError(null); }} />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold text-ink-2">
          <span>Ends <span className="font-normal text-ink-3">(optional)</span></span>
          <Input type="date" value={until} min={from || undefined} onChange={(e) => { setUntil(e.target.value); setError(null); }} />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold text-ink-2 sm:col-span-2">
          <span>Reason <span className="font-normal text-ink-3">(optional, the student sees this)</span></span>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={REASON_MAX} placeholder="e.g. Works night shifts" autoComplete="off" />
        </label>
      </div>

      <p className="mt-4 rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm text-ink-2">
        <Clock aria-hidden className="mr-1.5 inline size-4 align-[-3px]" />
        {individualSummary(days)}
      </p>

      {error && <div className="mt-3"><FormAlert>{error}</FormAlert></div>}

      <div className="mt-4 flex flex-wrap-reverse justify-end gap-2 max-sm:[&>*]:flex-1">
        <Button type="button" variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
        <Button type="submit" loading={pending} disabled={!ex && count === 0}>
          {!pending && <Check />} {count > 1 ? `Save for ${count} students` : "Save schedule"}
        </Button>
      </div>
    </form>
  );
}

/* ---------- Panel ---------- */

export function IndividualSchedules() {
  const [data, setData] = useState<{ schedules: IndividualSchedule[]; batches: BatchOption[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const { timetables } = useTimetables();

  const load = useCallback(async () => {
    const r = await adminListIndividualSchedulesAction();
    if (r.ok) {
      setData(r.data);
      setError(null);
    } else setError(r.message);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load from the server
    void load();
  }, [load]);

  const remove = async (s: IndividualSchedule) => {
    if (!window.confirm(`Remove ${s.studentName}'s personal schedule? They go back to their batch timetable.`)) return;
    const r = await adminRemoveIndividualScheduleAction(s.userId);
    setMsg(r.ok ? { tone: "success", text: `${s.studentName} is back on their batch timetable.` } : { tone: "error", text: r.message });
    void load();
  };

  const today = lagosToday();
  return (
    <Panel
      title={<span className="flex items-center gap-2">Individual schedules <MockBadge /></span>}
      action={<Button size="sm" onClick={() => { setMsg(null); setEditing({ kind: "new" }); }} disabled={!data}><Plus /> Set a schedule</Button>}
      bodyClassName="p-0"
    >
      {msg && <div className="p-4 pb-0"><FormAlert tone={msg.tone}>{msg.text}</FormAlert></div>}
      {error ? (
        <SectionError message={error} onRetry={load} />
      ) : !data ? (
        <LoadingBlock label="Loading personal schedules…" />
      ) : data.schedules.length === 0 ? (
        <EmptyState icon={Clock} title="No personal schedules yet" text="Use this for students who can't attend their batch, such as shift workers, or a batch that needs different times." />
      ) : (
        <ul className="divide-y divide-line-2">
          {data.schedules.map((s) => {
            const st = individualStatus(s, today);
            const on = s.days.filter((d) => !d.off).length;
            return (
              <li key={s.userId} className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5", st.state === "ended" && "opacity-75")}>
                <div className="min-w-0 basis-full sm:basis-48 sm:flex-none">
                  <b className="block text-sm text-ink [overflow-wrap:anywhere]">{s.studentName}</b>
                  <span className="block truncate text-xs text-ink-2">{s.email}</span>
                </div>
                <DayStrip days={s.days} />
                <div className="min-w-0 flex-1 basis-60 text-sm">
                  <b className="text-ink">{individualSummary(s.days)}</b>
                  {s.groupLabel && <span className="ml-2 rounded-full bg-violet-soft px-2 py-0.5 text-[11px] font-bold text-violet">{s.groupLabel}</span>}
                  <span className="block text-xs text-ink-2">
                    {on} day{on === 1 ? "" : "s"} a week · replaces {s.baseTimetable ? BATCH_LABELS[s.baseTimetable] : "their batch timetable"}
                    {s.reason ? ` · ${s.reason}` : ""}
                  </span>
                </div>
                <StatusPill tone={TONE[st.state]}>{st.label}</StatusPill>
                <span className="ml-auto flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => { setMsg(null); setEditing({ kind: "edit", schedule: s }); }} aria-label={`Edit ${s.studentName}'s schedule`}><Pencil /> Edit</Button>
                  <Button variant="ghost" size="icon-sm" onClick={() => remove(s)} aria-label={`Remove ${s.studentName}'s schedule`} className="text-accent-red hover:text-accent-red"><Trash2 /></Button>
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <Modal isOpen={!!editing} onClose={() => setEditing(null)} title={editing?.kind === "edit" ? "Edit personal schedule" : "Set a personal schedule"} size="md">
        {editing && data && (
          <ScheduleEditor
            editing={editing}
            batches={data.batches}
            schedules={data.schedules}
            timetables={timetables}
            onClose={() => setEditing(null)}
            onSaved={(text) => {
              setEditing(null);
              setMsg({ tone: "success", text });
              void load();
            }}
          />
        )}
      </Modal>
    </Panel>
  );
}

