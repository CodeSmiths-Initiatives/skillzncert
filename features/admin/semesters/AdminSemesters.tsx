"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Check, CheckCircle2, Clock, GraduationCap, History, Pencil, RefreshCw, Settings, Undo2, Users } from "lucide-react";
import {
  adminPromoteStudentsAction,
  adminSemestersAction,
  adminSetSemesterAction,
  adminUndoSemesterMoveAction,
  type SemesterRow,
} from "@/actions/admin/semester.actions";
import { EmptyState, LoadingBlock, MockBadge, PageHeader, Panel, SectionError, StatTile, StatusPill } from "@/components/dashboard/ui";
import { FilterBar, FilterSelect, Pagination, SearchField, Table } from "@/components/dashboard/table";
import { FormAlert } from "@/components/form/FormAlert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import {
  SEMESTERS,
  canUndo,
  feeState,
  moveLabel,
  formatDate,
  instalmentCovers,
  semesterLabel,
  semesterNow,
  type SemesterSettings,
  type Sessions,
} from "@/lib/semester/semesters";
import { cn } from "@/lib/utils";
import { SessionModal } from "./SessionModal";

type Data = { sessions: Sessions; settings: SemesterSettings; rows: SemesterRow[]; today: string };
const PAGE = 10;

function Dots({ row }: { row: SemesterRow }) {
  const r = row.record;
  return (
    <span className="flex gap-1" aria-hidden>
      {Array.from({ length: SEMESTERS }, (_, i) => (
        <i
          key={i}
          className={cn(
            "block h-1.5 w-4 rounded-full",
            r.status === "completed" || i < r.semester - 1 ? "bg-brand" : i === r.semester - 1 ? "bg-brand/40 ring-2 ring-brand/30" : "bg-line"
          )}
        />
      ))}
    </span>
  );
}

function FeeCell({ row }: { row: SemesterRow }) {
  const f = feeState(row.fee, row.record);
  if (f.none) return <span className="text-xs font-semibold text-warn">No plan yet</span>;
  return (
    <div className="min-w-[9rem]">
      <b className="text-sm text-ink">
        {f.planName.replace(/ Plan.*$/, "")} <span className="font-normal text-ink-2">{f.paid}/{f.parts}</span>
      </b>
      <span className="mt-1 flex gap-0.5" aria-hidden>
        {Array.from({ length: f.parts }, (_, i) => (
          <i key={i} className={cn("block h-1 flex-1 rounded-full", i < f.paid ? "bg-brand" : "bg-line")} />
        ))}
      </span>
      <span className={cn("mt-1 block text-xs font-semibold", f.tone === "ok" ? "text-brand-ink" : f.tone === "bad" ? "text-accent-red" : "text-warn")}>{f.label}</span>
    </div>
  );
}

function lastMoved(row: SemesterRow): string {
  const last = row.record.history[row.record.history.length - 1];
  return last ? formatDate(last.date.slice(0, 10)) : `Enrolled ${formatDate(row.record.enrolledAt.slice(0, 10))}`;
}

/* ---------- Promote ---------- */

function PromoteDialog({ rows, settings, onClose, onDone }: { rows: SemesterRow[]; settings: SemesterSettings; onClose: () => void; onDone: (text: string) => void }) {
  const list = rows.filter((r) => r.record.status !== "completed");
  const owing = list.filter((r) => !feeState(r.fee, r.record).cleared);
  const [hold, setHold] = useState(settings.holdUntilPaid);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const count = list.length - (hold ? owing.length : 0);
  const one = list.length === 1 ? list[0] : null;
  const groupCounts = new Map<number, number>();
  for (const r of list) groupCounts.set(r.record.semester, (groupCounts.get(r.record.semester) ?? 0) + 1);
  const groups = [...groupCounts].sort((a, b) => a[0] - b[0]);

  const go = () => {
    if (settings.requireNote && !note.trim()) return setError("Add a note for this promotion.");
    start(async () => {
      const r = await adminPromoteStudentsAction({ userIds: list.map((x) => x.userId), holdOwing: hold, note });
      if (!r.ok) return setError(r.message);
      const s = r.data;
      const who = s.promoted === 1 ? s.names[0] : `${s.promoted} students`;
      const parts = [
        s.promoted === 1 && s.completed ? `${who} completed the programme` : `${who} promoted`,
        s.promoted > 1 && s.completed ? `${s.completed} completed the programme` : "",
        s.heldOwing ? `${s.heldOwing} held back until they pay` : "",
      ].filter(Boolean);
      onDone(`${parts.join(" · ")}.`);
    });
  };

  if (!list.length) {
    return (
      <div className="pb-2">
        <p className="text-sm text-ink-2">These students have already completed the programme.</p>
        <div className="mt-4 flex justify-end"><Button variant="outline" onClick={onClose}>Close</Button></div>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); go(); }} className="pb-1">
      <p className="mb-3 text-sm text-ink-2">
        {one ? (
          <>
            <b className="text-ink">{one.name}</b> ·{" "}
            {one.record.semester >= SEMESTERS ? "Final semester: this completes the programme." : `Semester ${one.record.semester} to Semester ${one.record.semester + 1}`}
          </>
        ) : (
          "Each student moves up one semester. Students in Semester 4 complete the programme."
        )}
      </p>
      {!one && (
        <ul className="mb-4 divide-y divide-line-2 rounded-xl border border-line text-sm">
          {groups.map(([sem, n]) => (
            <li key={sem} className="flex items-center gap-2 px-3.5 py-2.5">
              <span className="text-ink-2">Semester {sem}</span>
              <ArrowRight aria-hidden className="size-4 text-ink-3" />
              <span className={cn("font-semibold", sem >= SEMESTERS ? "text-brand-ink" : "text-ink")}>{sem >= SEMESTERS ? "Programme complete" : `Semester ${sem + 1}`}</span>
              <b className="ml-auto text-ink">{n}</b>
            </li>
          ))}
        </ul>
      )}
      {owing.length > 0 && (
        <label className="mb-4 flex cursor-pointer gap-3 rounded-xl border border-warn/40 bg-warn-soft px-3.5 py-3 text-sm">
          <input type="checkbox" checked={hold} onChange={(e) => setHold(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--brand)]" />
          <span>
            <b className="block text-ink">
              {owing.length === 1 && one ? "Hasn't paid for the next semester" : `${owing.length} ${owing.length === 1 ? "student hasn't" : "students haven't"} paid for the next semester`}
            </b>
            <span className="text-ink-2">
              {one
                ? (() => {
                    const f = feeState(one.fee, one.record);
                    return f.none ? "No payment plan recorded yet. " : `${f.planName}: instalment ${f.nextInstalment} of ${f.parts} (${instalmentCovers(f.nextInstalment, f.parts)}) is unpaid. `;
                  })()
                : ""}
              Tick to keep {owing.length === 1 ? "them" : "them"} in their current semester until they pay.
            </span>
          </span>
        </label>
      )}
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink-2">
        <span>Note {settings.requireNote ? <span className="text-accent-red">*</span> : <span className="font-normal text-ink-3">(optional)</span>}</span>
        <Input value={note} onChange={(e) => { setNote(e.target.value); setError(null); }} maxLength={120} placeholder="e.g. End of Semester 2 promotion" aria-invalid={!!error || undefined} />
      </label>
      {settings.notify && <p className="mt-2 text-xs text-ink-2">A notification is recorded for each student who moves up.</p>}
      {error && <div className="mt-3"><FormAlert>{error}</FormAlert></div>}
      <div className="mt-4 flex flex-wrap-reverse justify-end gap-2 max-sm:[&>*]:flex-1">
        <Button type="button" variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
        <Button type="submit" loading={pending} disabled={count === 0}>
          {!pending && <Check />} {count === 0 ? "No one to promote" : one && one.record.semester >= SEMESTERS ? "Complete programme" : `Promote ${count} student${count === 1 ? "" : "s"}`}
        </Button>
      </div>
    </form>
  );
}

/* ---------- History ---------- */

function HistoryDialog({ row, onClose, onUndone }: { row: SemesterRow; onClose: () => void; onUndone: (text: string) => void }) {
  const r = row.record;
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [setting, setSetting] = useState(false);
  const [target, setTarget] = useState(r.status === "completed" ? SEMESTERS : r.semester);
  const [note, setNote] = useState("");
  const last = r.history[r.history.length - 1];
  const undoable = canUndo(r);
  const saveSet = () => {
    if (!note.trim()) return setError("Add a note explaining the change.");
    start(async () => {
      const x = await adminSetSemesterAction({ userId: row.userId, semester: target, note });
      if (!x.ok) return setError(x.message);
      onUndone(`${row.name} is now in Semester ${x.data.semester}.`);
    });
  };
  const undo = () => {
    if (!window.confirm(`Undo the latest move for ${row.name}? They go back to ${last.from === "completed" ? "Completed" : `Semester ${last.from}`}.`)) return;
    start(async () => {
      const x = await adminUndoSemesterMoveAction(row.userId);
      if (!x.ok) return setError(x.message);
      onUndone(`Undone: ${row.name} is back in Semester ${x.data.semester}.`);
    });
  };
  return (
    <div className="pb-2">
      <p className="mb-3 text-sm text-ink-2">
        <b className="text-ink [overflow-wrap:anywhere]">{row.name}</b> · {semesterLabel(r)}
        {r.status === "completed" ? "" : ` of ${SEMESTERS}`} · {r.session} session
      </p>
      <ol className="mb-4 grid grid-cols-5 gap-1 text-center text-[11px] font-semibold text-ink-2">
        {Array.from({ length: SEMESTERS + 1 }, (_, i) => {
          const done = r.status === "completed" || i < r.semester - 1;
          const cur = r.status !== "completed" && i === r.semester - 1;
          return (
            <li key={i} className="flex flex-col items-center gap-1">
              <span className={cn("grid size-8 place-items-center rounded-full border-2 text-xs font-bold", done || (i === SEMESTERS && r.status === "completed") ? "border-brand bg-brand text-white" : cur ? "border-brand text-brand-ink" : "border-line text-ink-3")}>
                {i === SEMESTERS ? <GraduationCap aria-hidden className="size-4" /> : done ? <Check aria-hidden className="size-4" /> : i + 1}
              </span>
              {i === SEMESTERS ? "Complete" : `Sem ${i + 1}`}
            </li>
          );
        })}
      </ol>
      <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-3">History</h3>
      <ul className="divide-y divide-line-2 rounded-xl border border-line text-sm">
        {[...r.history].reverse().map((h, i) => (
          <li key={i} className="px-3.5 py-2.5">
            <b className="block text-ink">{moveLabel(h)}</b>
            <span className="text-xs text-ink-2">
              {formatDate(h.date.slice(0, 10))} · by {h.by}
              {h.note ? ` · ${h.note}` : ""}
              {h.notified ? " · notification recorded" : ""}
            </span>
          </li>
        ))}
        <li className="px-3.5 py-2.5">
          <b className="block text-ink">Enrolled</b>
          <span className="text-xs text-ink-2">{formatDate(r.enrolledAt.slice(0, 10))}</span>
        </li>
      </ul>
      {setting && (
        <form noValidate onSubmit={(e) => { e.preventDefault(); saveSet(); }} className="mt-4 rounded-xl border border-line p-3.5">
          <h3 className="mb-1 text-sm font-bold text-ink">Set semester</h3>
          <p className="mb-3 text-xs text-ink-2">Corrects the student&apos;s semester, e.g. a wrong starting semester. Recorded in the history as a change, not a promotion.</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink-2">
              Semester
              <Select value={target} onChange={(e) => { setTarget(Number(e.target.value)); setError(null); }}>
                {Array.from({ length: SEMESTERS }, (_, i) => (
                  <option key={i + 1} value={i + 1}>Semester {i + 1}</option>
                ))}
              </Select>
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink-2">
              <span>Note <span className="text-accent-red">*</span></span>
              <Input value={note} onChange={(e) => { setNote(e.target.value); setError(null); }} maxLength={120} placeholder="e.g. Transfer records checked: starts in Semester 2" />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap-reverse justify-end gap-2 max-sm:[&>*]:flex-1">
            <Button type="button" variant="outline" onClick={() => { setSetting(false); setError(null); }} disabled={pending}>Cancel</Button>
            <Button type="submit" loading={pending}>{!pending && <Check />} Save semester</Button>
          </div>
        </form>
      )}
      {error && <div className="mt-3"><FormAlert>{error}</FormAlert></div>}
      {!setting && (
        <div className="mt-4 flex flex-wrap-reverse justify-end gap-2 max-sm:[&>*]:flex-1">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button variant="outline" onClick={() => { setSetting(true); setError(null); }}>
            <Pencil /> Set semester
          </Button>
          {undoable && (
            <Button variant="outline" onClick={undo} loading={pending}>
              {!pending && <Undo2 />} Undo latest move
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- Page ---------- */

export function AdminSemesters() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [promoting, setPromoting] = useState<SemesterRow[] | null>(null);
  const [history, setHistory] = useState<SemesterRow | null>(null);
  const [editDates, setEditDates] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    const r = await adminSemestersAction();
    setRefreshing(false);
    if (r.ok) {
      setData(r.data);
      setError(null);
    } else setError(r.message);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load from the server
    void load();
  }, [load]);

  const changed = (text: string) => {
    setPromoting(null);
    setHistory(null);
    setSelected(new Set());
    setMsg(text);
    window.dispatchEvent(new Event("snc:semesters-changed"));
    void load();
  };

  const rows = useMemo(() => {
    if (!data) return [];
    const term = q.trim().toLowerCase();
    return data.rows.filter((r) => {
      if (term && !`${r.name} ${r.email} ${r.batchName ?? ""}`.toLowerCase().includes(term)) return false;
      if (filter === "due") return r.due;
      if (filter === "completed") return r.record.status === "completed";
      if (filter !== "all") return r.record.status !== "completed" && r.record.semester === Number(filter);
      return true;
    });
  }, [data, q, filter]);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice((Math.min(page, pageCount) - 1) * PAGE, Math.min(page, pageCount) * PAGE);

  if (error && !data) {
    return (
      <div>
        <PageHeader title="Semesters & promotion" />
        <Panel><SectionError message={error} onRetry={load} /></Panel>
      </div>
    );
  }
  if (!data) {
    return (
      <div>
        <PageHeader title="Semesters & promotion" />
        <Panel><LoadingBlock label="Loading semesters…" /></Panel>
      </div>
    );
  }

  const now = semesterNow(data.sessions, data.today);
  const cur = data.sessions.list.find((s) => s.key === data.sessions.current) ?? data.sessions.list[0];
  const due = data.rows.filter((r) => r.due);
  const active = data.rows.filter((r) => r.record.status !== "completed");
  const completed = data.rows.length - active.length;
  const sub =
    now.state === "running"
      ? `${now.entry.session} session · Semester ${now.entry.n} in progress · ends ${formatDate(now.entry.end)}`
      : now.state === "break"
        ? `Semester break · Semester ${now.next.n} (${now.next.session}) starts ${formatDate(now.next.start)}`
        : now.state === "upcoming"
          ? `${now.next.session} session starts ${formatDate(now.next.start)}`
          : "All sessions have ended · add the next session in Settings";
  const pageIds = shown.filter((r) => r.record.status !== "completed").map((r) => r.userId);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.has(id));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Semesters & promotion"
        sub={<span className="flex flex-wrap items-center gap-2">{sub} <MockBadge /></span>}
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard/settings#academic"><Settings /> Academic settings</Link>
            </Button>
            <Button variant="outline" size="sm" onClick={load} loading={refreshing}>{!refreshing && <RefreshCw />} Refresh</Button>
          </>
        }
      />

      {msg && <FormAlert tone="success">{msg}</FormAlert>}

      {cur && (
        <Panel
          title={`${cur.key} session`}
          action={<Button variant="ghost" size="sm" onClick={() => setEditDates(true)}><Pencil /> Edit dates</Button>}
        >
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {cur.semesters.map((s, i) => {
              const state = data.today > s.end ? "ended" : data.today >= s.start ? "running" : "upcoming";
              const span = +new Date(s.end) - +new Date(s.start);
              const pct = state === "running" ? Math.round(((+new Date(data.today) - +new Date(s.start)) / span) * 100) : state === "ended" ? 100 : 0;
              return (
                <li key={i} className={cn("rounded-xl border p-3", state === "running" ? "border-brand bg-brand-soft" : "border-line")}>
                  <b className="block text-sm text-ink">Semester {i + 1}</b>
                  <span className="block text-xs text-ink-2">{formatDate(s.start, false)} – {formatDate(s.end, false)}</span>
                  <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
                    <i className="block h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                  </span>
                  <span className="mt-1 block text-[11px] font-semibold text-ink-2">{state === "running" ? `In progress · ${pct}%` : state === "ended" ? "Ended" : "Upcoming"}</span>
                </li>
              );
            })}
          </ol>
        </Panel>
      )}

      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
        <StatTile icon={Clock} tone={due.length ? "red" : "brand"} label="Due for promotion" value={due.length} />
        <StatTile icon={Users} label="Active students" value={active.length} hint={Array.from({ length: SEMESTERS }, (_, i) => `S${i + 1}: ${active.filter((r) => r.record.semester === i + 1).length}`).join(" · ")} />
        <StatTile icon={GraduationCap} tone="violet" label="Completed" value={completed} />
        <StatTile icon={CheckCircle2} label="Fees cleared for next semester" value={active.filter((r) => feeState(r.fee, r.record).cleared).length} />
      </div>

      <Panel title="Students" bodyClassName="p-0">
        <FilterBar>
          <SearchField label="Search students" placeholder="Search student, email or batch…" value={q} onChange={(v) => { setQ(v); setPage(1); }} />
          <FilterSelect label="Filter" value={filter} onChange={(v) => { setFilter(v); setPage(1); }}>
            <option value="all">All students</option>
            <option value="due">Due ({due.length})</option>
            {Array.from({ length: SEMESTERS }, (_, i) => (
              <option key={i} value={String(i + 1)}>Semester {i + 1}</option>
            ))}
            <option value="completed">Completed</option>
          </FilterSelect>
          <Button size="sm" disabled={!due.length} onClick={() => { setMsg(null); setPromoting(due); }}>
            <ArrowRight /> Promote all due ({due.length})
          </Button>
        </FilterBar>

        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-line-2 bg-brand-soft px-5 py-2.5 text-sm">
            <b className="text-ink">{selected.size} selected</b>
            <Button size="sm" onClick={() => { setMsg(null); setPromoting(data.rows.filter((r) => selected.has(r.userId))); }}>Promote selected</Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
          </div>
        )}

        {data.rows.length === 0 ? (
          <EmptyState icon={GraduationCap} title="No enrolled students yet" text="Students appear here once their payment is confirmed." />
        ) : rows.length === 0 ? (
          <EmptyState icon={Users} title="No students match" text="Try a different search or filter." />
        ) : (
          <>
            <Table
              minWidth={960}
              head={[
                <label key="all" className="flex size-11 cursor-pointer items-center justify-center">
                  <input
                    type="checkbox"
                    aria-label="Select all on this page"
                    checked={allOnPage}
                    onChange={() =>
                      setSelected((s) => {
                        const n = new Set(s);
                        for (const id of pageIds) if (allOnPage) n.delete(id); else n.add(id);
                        return n;
                      })
                    }
                    className="size-5 accent-[var(--brand)]"
                  />
                </label>,
                "Student",
                "Semester",
                "Status",
                "Plan & fees",
                "Last moved",
                <span key="a" className="sr-only">Actions</span>,
              ]}
            >
              {shown.map((r) => {
                const done = r.record.status === "completed";
                return (
                  <tr key={r.userId} className="hover:bg-hover">
                    <td className="px-2 py-2">
                      {!done && (
                        <label className="flex size-11 cursor-pointer items-center justify-center">
                          <input
                            type="checkbox"
                            aria-label={`Select ${r.name}`}
                            checked={selected.has(r.userId)}
                            onChange={() => setSelected((s) => { const n = new Set(s); if (n.has(r.userId)) n.delete(r.userId); else n.add(r.userId); return n; })}
                            className="size-5 accent-[var(--brand)]"
                          />
                        </label>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <b className="block text-ink">{r.name}</b>
                      <span className="text-xs text-ink-2">{r.email}{r.batchName ? ` · ${r.batchName}` : ""}</span>
                    </td>
                    <td className="px-5 py-3">
                      <span className="block text-sm font-semibold text-ink">{semesterLabel(r.record)}</span>
                      <Dots row={r} />
                    </td>
                    <td className="px-5 py-3">
                      {done ? <StatusPill tone="ok">Completed</StatusPill> : r.due ? <StatusPill tone="bad">Due</StatusPill> : <StatusPill tone="neutral">In progress</StatusPill>}
                    </td>
                    <td className="px-5 py-3"><FeeCell row={r} /></td>
                    <td className="whitespace-nowrap px-5 py-3 text-sm text-ink-2">{lastMoved(r)}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <span className="inline-flex gap-1">
                        <Button variant="ghost" size="icon-sm" aria-label={`Semester history for ${r.name}`} onClick={() => { setMsg(null); setHistory(r); }}><History /></Button>
                        {!done && r.due && (
                          <Button size="sm" onClick={() => { setMsg(null); setPromoting([r]); }}>
                            {r.record.semester >= SEMESTERS ? "Complete" : "Promote"}
                          </Button>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </Table>
            <Pagination page={Math.min(page, pageCount)} pageCount={pageCount} total={rows.length} onPage={setPage} label="students" />
          </>
        )}
      </Panel>

      <Modal isOpen={!!promoting} onClose={() => setPromoting(null)} title={promoting?.length === 1 ? `Promote ${promoting[0].name}` : `Promote ${promoting?.length ?? 0} students`} size="sm">
        {promoting && <PromoteDialog rows={promoting} settings={data.settings} onClose={() => setPromoting(null)} onDone={changed} />}
      </Modal>
      <Modal isOpen={!!history} onClose={() => setHistory(null)} title="Semester history" size="sm">
        {history && <HistoryDialog row={history} onClose={() => setHistory(null)} onUndone={changed} />}
      </Modal>
      <SessionModal
        session={editDates && cur ? cur : null}
        isNew={false}
        onClose={() => setEditDates(false)}
        onSaved={() => { setEditDates(false); changed("Session dates saved."); }}
      />
    </div>
  );
}
