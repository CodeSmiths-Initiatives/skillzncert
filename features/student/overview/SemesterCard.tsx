"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Check, CircleCheck, Clock, CreditCard, GraduationCap } from "lucide-react";
import { getMySemesterAction, type MySemester } from "@/actions/student/student.actions";
import { MockBadge, Panel, StatusPill } from "@/components/dashboard/ui";
import { SEMESTERS, feeState, formatDate } from "@/lib/semester/semesters";
import { cn } from "@/lib/utils";

/** Flag only (mock): the student's semester, fee cover and what happens next. Hidden when admissions turns it off. */
export function SemesterCard() {
  const [data, setData] = useState<MySemester | null>(null);
  useEffect(() => {
    void getMySemesterAction().then((r) => r.ok && setData(r.data));
  }, []);
  if (!data) return null;

  const r = data.record;
  const done = r.status === "completed";
  const last = r.history[r.history.length - 1];
  const fee = feeState(data.fee, r);
  const n = data.now;

  return (
    <Panel
      title={<span className="flex items-center gap-2">Academic progress <MockBadge /></span>}
      action={<StatusPill tone={data.due ? "warn" : "ok"}>{r.session} session</StatusPill>}
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-ink-2">{done ? "Status" : "Current semester"}</p>
          <p className="text-2xl font-bold text-ink">
            {done ? "Programme complete" : `Semester ${r.semester}`}
            {!done && <span className="text-base font-semibold text-ink-2"> of {SEMESTERS}</span>}
          </p>
        </div>
        {last && last.kind === "promote" && last.to !== "completed" && !done && (
          <span className="text-xs text-ink-2">Promoted {formatDate(last.date.slice(0, 10))}</span>
        )}
      </div>

      <ol className="mt-4 grid grid-cols-5 gap-1 text-center text-[11px] font-semibold text-ink-2" aria-label="Semesters">
        {Array.from({ length: SEMESTERS + 1 }, (_, i) => {
          const finish = i === SEMESTERS;
          const complete = done || i < r.semester - 1;
          const current = !done && i === r.semester - 1;
          return (
            <li key={i} className="flex flex-col items-center gap-1" aria-current={current ? "step" : undefined}>
              <span
                className={cn(
                  "grid size-8 place-items-center rounded-full border-2 text-xs font-bold",
                  complete || (finish && done) ? "border-brand bg-brand text-white" : current ? "border-brand text-brand-ink" : "border-line text-ink-3"
                )}
              >
                {finish ? <GraduationCap aria-hidden className="size-4" /> : complete ? <Check aria-hidden className="size-4" /> : i + 1}
              </span>
              {finish ? "Finish" : `Sem ${i + 1}`}
            </li>
          );
        })}
      </ol>

      {!done && !fee.none && (
        <div className={cn("mt-4 flex flex-wrap items-center gap-2.5 rounded-xl px-3.5 py-3 text-sm", fee.tone === "ok" ? "bg-brand-soft text-brand-ink" : fee.tone === "bad" ? "bg-accent-red-soft text-accent-red" : "bg-warn-soft text-warn")}>
          {fee.tone === "ok" ? <CircleCheck aria-hidden className="size-4 shrink-0" /> : <CreditCard aria-hidden className="size-4 shrink-0" />}
          <span className="min-w-0 flex-1">
            {fee.paid >= fee.parts
              ? "Your plan is fully paid. All semesters are covered."
              : fee.owesNow
                ? `Instalment ${fee.nextInstalment} is unpaid. It covers your current semester.`
                : fee.cleared
                  ? `Semester ${Math.min(r.semester + 1, SEMESTERS)} is paid for.`
                  : `Pay instalment ${fee.nextInstalment} of ${fee.parts} before you can move to Semester ${r.semester + 1}.`}
          </span>
          {(fee.owesNow || !fee.cleared) && fee.paid < fee.parts && (
            <Link href="/dashboard/payments" className="font-bold underline underline-offset-2 pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center">
              Pay now
            </Link>
          )}
        </div>
      )}

      <div className="mt-3 flex gap-2.5 text-sm text-ink-2">
        {done ? (
          <>
            <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-ink" />
            <p>
              <b className="block text-ink">Programme completed{r.completedAt ? ` on ${formatDate(r.completedAt.slice(0, 10))}` : ""}</b>
              Congratulations, you finished all four semesters.
            </p>
          </>
        ) : data.due ? (
          <>
            <Clock aria-hidden className="mt-0.5 size-4 shrink-0 text-warn" />
            <p>
              <b className="block text-ink">Semester {r.semester} has ended</b>
              The admissions office will move you to {r.semester >= SEMESTERS ? "programme completion" : `Semester ${r.semester + 1}`} shortly. Nothing to do on your side.
            </p>
          </>
        ) : (
          <>
            <CalendarDays aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-ink" />
            <p>
              <b className="block text-ink">
                {n.state === "running" ? `Current semester ends ${formatDate(n.entry.end)}` : n.state === "break" || n.state === "upcoming" ? `Next semester starts ${formatDate(n.next.start)}` : "Session dates coming soon"}
              </b>
              At the end of each semester, the admissions office moves you up to the next one.
            </p>
          </>
        )}
      </div>
    </Panel>
  );
}
