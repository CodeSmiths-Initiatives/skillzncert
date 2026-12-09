"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { CalendarRange, Pencil, Plus, Trash2 } from "lucide-react";
import {
  adminDeleteSessionAction,
  adminGetSemesterSettingsAction,
  adminSaveSemesterSettingsAction,
  adminSetCurrentSessionAction,
} from "@/actions/admin/semester.actions";
import { LoadingBlock, MockBadge, Panel, SectionError, StatusPill } from "@/components/dashboard/ui";
import { FormAlert } from "@/components/form/FormAlert";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { SEMESTERS, formatDate, lagosToday, type SemesterSettings, type Session, type Sessions } from "@/lib/semester/semesters";
import { SessionModal, nextSession } from "./SessionModal";

const PREFS: [keyof SemesterSettings, string, string][] = [
  ["holdUntilPaid", "Hold promotion until paid", "Students who owe fees for the next semester are held back by default when promoting"],
  ["requireNote", "Require a note", "Ask for a note every time students are promoted"],
  ["showToStudents", "Show semesters to students", "Students see their semester and progress on their dashboard"],
  ["notify", "Notify students", "Record a message for students when they move up (sending is not set up yet)"],
];

const SEMESTER_LAST = SEMESTERS - 1;

function sessionState(s: Session, current: string, today: string): { label: string; tone: "ok" | "neutral" | "info" } {
  if (s.key === current) return { label: "Current", tone: "ok" };
  if (s.semesters[SEMESTER_LAST].end < today) return { label: "Ended", tone: "neutral" };
  return { label: s.semesters[0].start > today ? "Upcoming" : "Running", tone: "info" };
}

/** Settings → Academic (flag only, mock). */
export function AcademicSettings() {
  const [data, setData] = useState<{ settings: SemesterSettings; sessions: Sessions } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [editing, setEditing] = useState<{ session: Session; isNew: boolean } | null>(null);
  const [pending, start] = useTransition();

  const load = useCallback(async () => {
    const r = await adminGetSemesterSettingsAction();
    if (r.ok) setData(r.data);
    else setError(r.message);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load from the server
    void load();
  }, [load]);

  const saveSettings = (patch: Partial<SemesterSettings>, done: string) => {
    if (!data) return;
    const next = { ...data.settings, ...patch };
    setData({ ...data, settings: next });
    start(async () => {
      const r = await adminSaveSemesterSettingsAction(next);
      if (!r.ok) {
        setMsg({ tone: "error", text: r.message });
        return void load();
      }
      setMsg({ tone: "success", text: done });
      window.dispatchEvent(new Event("snc:semesters-changed"));
    });
  };

  const sessionAction = (fn: () => Promise<{ ok: true; data: Sessions } | { ok: false; message: string }>, done: string) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return setMsg({ tone: "error", text: r.message });
      setData((d) => (d ? { ...d, sessions: r.data } : d));
      setMsg({ tone: "success", text: done });
      window.dispatchEvent(new Event("snc:semesters-changed"));
    });

  const today = lagosToday();
  return (
    <Panel title={<span id="academic" className="flex scroll-mt-24 items-center gap-2">Academic <MockBadge /></span>}>
      {error ? (
        <SectionError message={error} onRetry={load} />
      ) : !data ? (
        <LoadingBlock label="Loading academic settings…" />
      ) : (
        <div className="flex flex-col gap-5">
          {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}

          <section>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-ink">Sessions</h3>
              <Button variant="outline" size="sm" onClick={() => setEditing({ session: nextSession(data.sessions, data.settings.lengthMonths), isNew: true })}>
                <Plus /> Add session
              </Button>
            </div>
            <ul className="divide-y divide-line-2 rounded-xl border border-line">
              {[...data.sessions.list].sort((a, b) => b.key.localeCompare(a.key)).map((s) => {
                const st = sessionState(s, data.sessions.current, today);
                return (
                  <li key={s.key} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                    <CalendarRange aria-hidden className="size-4 shrink-0 text-brand-ink" />
                    <div className="min-w-0 flex-1 basis-52">
                      <b className="text-sm text-ink">{s.key} session</b>
                      <span className="block text-xs text-ink-2">
                        {formatDate(s.semesters[0].start)} – {formatDate(s.semesters[SEMESTER_LAST].end)}
                      </span>
                    </div>
                    <StatusPill tone={st.tone}>{st.label}</StatusPill>
                    <span className="flex flex-wrap gap-1">
                      {s.key !== data.sessions.current && (
                        <Button variant="ghost" size="sm" disabled={pending} onClick={() => sessionAction(() => adminSetCurrentSessionAction(s.key), `${s.key} is now the current session.`)}>
                          Make current
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" onClick={() => setEditing({ session: s, isNew: false })} aria-label={`Edit ${s.key} dates`}>
                        <Pencil /> Dates
                      </Button>
                      {s.key !== data.sessions.current && data.sessions.list.length > 1 && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-accent-red hover:text-accent-red"
                          aria-label={`Delete ${s.key} session`}
                          disabled={pending}
                          onClick={() => {
                            if (window.confirm(`Delete the ${s.key} session? Its four semester dates are removed. Students' semesters and history are not changed.`)) {
                              sessionAction(() => adminDeleteSessionAction(s.key), `${s.key} session deleted.`);
                            }
                          }}
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-ink-2">
              Semester length
              <Select value={data.settings.lengthMonths} onChange={(e) => saveSettings({ lengthMonths: Number(e.target.value) }, `New sessions will use ${e.target.value}-month semesters.`)}>
                {[3, 4, 6].map((m) => (
                  <option key={m} value={m}>{m} months</option>
                ))}
              </Select>
              <span className="text-xs font-normal text-ink-3">Used to fill in a new session&apos;s dates.</span>
            </label>
            <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-ink-2">
              Grace period
              <Select
                value={data.settings.graceDays}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  saveSettings({ graceDays: v }, v ? `Students show as due ${v} days after a semester ends.` : "Students show as due as soon as a semester ends.");
                }}
              >
                {[0, 7, 14, 30].map((d) => (
                  <option key={d} value={d}>{d ? `${d} days` : "None"}</option>
                ))}
              </Select>
              <span className="text-xs font-normal text-ink-3">Days after a semester ends before students show as due.</span>
            </label>
          </section>

          <ul className="divide-y divide-line-2">
            {PREFS.map(([key, title, hint]) => {
              const on = data.settings[key] === true;
              return (
                <li key={key} className="flex items-center gap-4 py-3">
                  <div className="flex-1">
                    <p className="font-semibold text-ink">{title}</p>
                    <p className="text-xs text-ink-2">{hint}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={title}
                    disabled={pending}
                    onClick={() => saveSettings({ [key]: !on } as Partial<SemesterSettings>, `${title}: ${on ? "off" : "on"}.`)}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition after:absolute after:-inset-y-2.5 after:inset-x-0 after:content-[''] disabled:opacity-60 ${on ? "bg-brand" : "bg-line"}`}
                  >
                    <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <SessionModal
        session={editing?.session ?? null}
        isNew={editing?.isNew ?? false}
        onClose={() => setEditing(null)}
        onSaved={(s) => {
          setData((d) => (d ? { ...d, sessions: s } : d));
          setMsg({ tone: "success", text: editing?.isNew ? "Session added." : "Session dates saved." });
          setEditing(null);
          window.dispatchEvent(new Event("snc:semesters-changed"));
        }}
      />
    </Panel>
  );
}
