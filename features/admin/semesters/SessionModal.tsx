"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { adminSaveSessionAction } from "@/actions/admin/semester.actions";
import { FormAlert } from "@/components/form/FormAlert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { SEMESTERS, defaultSemesters, validateSession, type SemesterDates, type Session, type Sessions } from "@/lib/semester/semesters";

/** Next session after the latest one: same start month a year later, `lengthMonths` per semester. */
export function nextSession(sessions: Sessions, lengthMonths: number): Session {
  const last = [...sessions.list].sort((a, b) => a.key.localeCompare(b.key)).pop();
  const startYear = last ? Number(last.key.slice(0, 4)) + 1 : new Date().getFullYear();
  const startMonthDay = last ? last.semesters[0].start.slice(4) : "-06-01";
  return { key: `${startYear}/${startYear + 1}`, semesters: defaultSemesters(`${startYear}${startMonthDay}`, lengthMonths) };
}

function SessionForm({ initial, isNew, onClose, onSaved }: { initial: Session; isNew: boolean; onClose: () => void; onSaved: (s: Sessions) => void }) {
  const [key, setKey] = useState(initial.key);
  const [dates, setDates] = useState<SemesterDates[]>(initial.semesters);
  const [makeCurrent, setMakeCurrent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const set = (i: number, k: keyof SemesterDates, v: string) => {
    setDates((d) => d.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
    setError(null);
  };
  const save = () => {
    const invalid = validateSession(key, dates);
    if (invalid) return setError(invalid);
    start(async () => {
      const r = await adminSaveSessionAction({ key, semesters: dates, makeCurrent, originalKey: isNew ? undefined : initial.key });
      if (!r.ok) return setError(r.message);
      onSaved(r.data);
    });
  };

  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); save(); }} className="pb-1">
      <label className="mb-4 flex max-w-xs flex-col gap-1.5 text-sm font-semibold text-ink-2">
        Session
        <Input value={key} onChange={(e) => { setKey(e.target.value); setError(null); }} placeholder="2027/2028" inputMode="numeric" maxLength={9} />
      </label>
      <ul className="flex flex-col gap-3">
        {Array.from({ length: SEMESTERS }, (_, i) => (
          <li key={i} className="rounded-xl border border-line p-3">
            <p className="mb-2 text-sm font-bold text-ink">Semester {i + 1}</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-ink-2">
                Starts
                <Input type="date" value={dates[i]?.start ?? ""} onChange={(e) => set(i, "start", e.target.value)} />
              </label>
              <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-ink-2">
                Ends
                <Input type="date" value={dates[i]?.end ?? ""} min={dates[i]?.start || undefined} onChange={(e) => set(i, "end", e.target.value)} />
              </label>
            </div>
          </li>
        ))}
      </ul>
      {isNew && (
        <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-ink-2">
          <input type="checkbox" checked={makeCurrent} onChange={(e) => setMakeCurrent(e.target.checked)} className="size-5 accent-[var(--brand)]" />
          Make this the current session
        </label>
      )}
      {error && <div className="mt-3"><FormAlert>{error}</FormAlert></div>}
      <div className="mt-4 flex flex-wrap-reverse justify-end gap-2 max-sm:[&>*]:flex-1">
        <Button type="button" variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
        <Button type="submit" loading={pending}>{!pending && <Check />} Save dates</Button>
      </div>
    </form>
  );
}

export function SessionModal({ session, isNew, onClose, onSaved }: { session: Session | null; isNew: boolean; onClose: () => void; onSaved: (s: Sessions) => void }) {
  return (
    <Modal isOpen={!!session} onClose={onClose} title={isNew ? "Add a session" : `${session?.key} session dates`} size="sm">
      {session && <SessionForm key={session.key} initial={session} isNew={isNew} onClose={onClose} onSaved={onSaved} />}
    </Modal>
  );
}
