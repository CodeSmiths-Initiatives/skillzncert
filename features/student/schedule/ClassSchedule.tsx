"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, CalendarPlus, ChevronDown, Repeat, Users } from "lucide-react";
import { getHybridPlanAction, getScheduleRequestsAction, requestBatchChangeAction, saveHybridDaysAction } from "@/actions/student/student.actions";
import { EmptyState, LoadingBlock, MockBadge, PageHeader, Panel, SectionError, StatusPill } from "@/components/dashboard/ui";
import { FormAlert } from "@/components/form/FormAlert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { NEW_FEATURES_ENABLED } from "@/lib/config/features";
import { buildScheduleIcs, downloadIcs, googleCalendarLinks } from "@/lib/student/ics";
import { shortDate } from "@/lib/student/format";
import type { WeekDay } from "@/lib/types/application.types";
import type { BatchChangeRequest, HybridDaysPreference } from "@/lib/types/schedule-request.types";
import { BATCH_LABELS, type BatchType } from "@/lib/types/schedule.types";
import { cn } from "@/lib/utils";
import { useEnrollment, useTimetables } from "../useStudentBasics";
import { Timetable } from "./Timetable";
import { getUserPaymentDues } from "@/actions/payment/payment-dues.actions";

const BATCHES: BatchType[] = ["morning", "noon", "evening"];

export function ClassSchedule() {
  const { enrollment, state: eState, reload: reloadEnrollment } = useEnrollment();
  const { timetables, state: tState, reload: reloadTimetables } = useTimetables();
  // Decision 1: no time-of-day batch is stored yet, so the student picks which timetable to view.
  const [timeBatch, setTimeBatch] = useState<BatchType>("morning");
  const schedule = timetables[timeBatch];

  const exportCalendar = async () => {
    if (!schedule) return;
    const dues = await getUserPaymentDues().catch(() => null);
    const dueEvents =
      dues && dues.success
        ? dues.data
            .filter((d) => d.status === "pending" || d.status === "overdue")
            .map((d) => ({ date: d.dueDate, label: `Skillz'n'Cert instalment ${d.installmentNumber} due` }))
        : [];
    downloadIcs(
      `skillzncert-${timeBatch}-classes.ics`,
      buildScheduleIcs({ title: `Skillz'n'Cert class (${BATCH_LABELS[timeBatch]})`, schedule, weeks: 12, dues: dueEvents })
    );
  };

  if (eState === "loading" || tState === "loading") {
    return (
      <div>
        <PageHeader title="Class schedule" />
        <Panel>
          <LoadingBlock label="Loading your schedule…" />
        </Panel>
      </div>
    );
  }
  if (eState === "error" || tState === "error") {
    return (
      <div>
        <PageHeader title="Class schedule" />
        <Panel>
          <SectionError
            message="We couldn't load your schedule. Check your connection and try again."
            onRetry={() => {
              void reloadEnrollment();
              void reloadTimetables();
            }}
          />
        </Panel>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Class schedule"
        sub="Your batch and weekly class times."
        actions={
          schedule && (
            <>
              <Button variant="outline" size="sm" onClick={exportCalendar}>
                <CalendarPlus /> Add to calendar
              </Button>
              <details className="group relative">
                <summary className={cn(buttonVariants({ variant: "outline", size: "sm" }), "list-none [&::-webkit-details-marker]:hidden")}>
                  <CalendarDays /> Google Calendar
                  <ChevronDown className="transition group-open:rotate-180" />
                </summary>
                <ul className="absolute right-0 z-20 mt-2 w-max max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-pop max-sm:left-0 max-sm:right-auto">
                  {googleCalendarLinks({ title: `Skillz'n'Cert class (${BATCH_LABELS[timeBatch]})`, schedule, weeks: 12 }).map((l) => (
                    <li key={l.day}>
                      <a
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-11 items-center px-4 text-sm font-semibold text-ink-2 hover:bg-hover hover:text-ink"
                      >
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            </>
          )
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Panel
          title="This week"
          action={
            <label className="flex items-center gap-2 text-sm text-ink-2">
              <span className="hidden sm:inline">Class time</span>
              <Select
                value={timeBatch}
                onChange={(e) => setTimeBatch(e.target.value as BatchType)}
                className="h-9 w-40 rounded-[10px] text-sm pointer-coarse:h-11"
                aria-label="Class time"
              >
                {BATCHES.map((b) => (
                  <option key={b} value={b}>
                    {BATCH_LABELS[b]}
                  </option>
                ))}
              </Select>
            </label>
          }
          bodyClassName="p-0"
        >
          {schedule ? (
            <Timetable schedule={schedule} />
          ) : (
            <EmptyState icon={CalendarDays} title="Timetable not published yet" text={`The ${BATCH_LABELS[timeBatch].toLowerCase()} timetable will appear here once admissions publishes it.`} />
          )}
        </Panel>

        <div className="flex flex-col gap-5">
          <Panel title="Your batch">
            {eState === "none" ? (
              <EmptyState
                icon={Users}
                title="No application yet"
                text="Complete your application and choose a plan to get a batch."
                action={
                  <Button asChild size="sm">
                    <Link href="/onboarding">
                      Start application <ArrowRight />
                    </Link>
                  </Button>
                }
              />
            ) : enrollment?.batchName ? (
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-[13px] bg-brand-soft text-brand-ink">
                  <Users className="size-5" />
                </span>
                <div>
                  <p className="text-xl font-bold text-ink">{enrollment.batchName}</p>
                  <p className="text-sm text-ink-3">Assigned when your payment was confirmed</p>
                </div>
              </div>
            ) : (
              <EmptyState
                icon={Users}
                title="No batch yet"
                text={enrollment?.isPaymentDone ? "You'll be placed in a batch shortly." : "You'll be placed in a batch after your payment is confirmed."}
                action={
                  !enrollment?.isPaymentDone && (
                    <Button asChild size="sm">
                      <Link href="/payment">
                        Choose a plan <ArrowRight />
                      </Link>
                    </Button>
                  )
                }
              />
            )}
          </Panel>
          {NEW_FEATURES_ENABLED && <HybridDays timeBatch={timeBatch} />}
          {NEW_FEATURES_ENABLED && enrollment?.isPaymentDone && <ScheduleRequests current={timeBatch} />}
        </div>
      </div>
    </div>
  );
}

/* ---------- Flag only (mock): the admin's online / in-person plan for this batch ---------- */
function HybridDays({ timeBatch }: { timeBatch: BatchType }) {
  const [plan, setPlan] = useState<Partial<Record<WeekDay, "online" | "physical">> | null>(null);
  useEffect(() => {
    void getHybridPlanAction().then((r) => r.ok && setPlan(r.data[timeBatch] ?? {}));
  }, [timeBatch]);
  if (!plan) return null;
  const inPerson = (Object.entries(plan) as [WeekDay, string][]).filter(([, m]) => m === "physical").map(([d]) => d);
  return (
    <Panel title={<span className="flex items-center gap-2">Hybrid classes <MockBadge /></span>}>
      <p className="text-sm text-ink-2">
        {inPerson.length ? (
          <>In person on <b className="text-ink">{inPerson.join(", ")}</b>; other class days are online.</>
        ) : (
          "All classes for this batch are online for now."
        )}
      </p>
    </Panel>
  );
}

/* ---------- Flag only (mock): batch change request + hybrid in-person days ---------- */
const DAYS: WeekDay[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function ScheduleRequests({ current }: { current: BatchType }) {
  const [requests, setRequests] = useState<BatchChangeRequest[]>([]);
  const [hybrid, setHybrid] = useState<HybridDaysPreference>({ inPersonDays: [], updatedAt: null });
  const [to, setTo] = useState<BatchType | "">("");
  const [reason, setReason] = useState("");
  const [days, setDays] = useState<WeekDay[]>([]);
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    void getScheduleRequestsAction().then((r) => {
      if (r.ok) {
        setRequests(r.data.requests);
        setHybrid(r.data.hybrid);
        setDays(r.data.hybrid.inPersonDays);
      }
    });
  }, []);

  const submit = () =>
    start(async () => {
      const r = await requestBatchChangeAction({ from: current, to, reason });
      if (!r.ok) return setMsg({ tone: "error", text: r.message });
      setRequests((x) => [r.data, ...x]);
      setTo("");
      setReason("");
      setMsg({ tone: "success", text: "Request sent. Admissions will reply within 2 working days." });
    });

  const saveDays = () =>
    start(async () => {
      const r = await saveHybridDaysAction(days);
      if (!r.ok) return setMsg({ tone: "error", text: r.message });
      setHybrid(r.data);
      setMsg({ tone: "success", text: "In-person days saved." });
    });

  return (
    <Panel title={<span className="flex items-center gap-2">Change batch <MockBadge /></span>}>
      <div className="flex flex-col gap-3">
        {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
        <Select value={to} onChange={(e) => setTo(e.target.value as BatchType)} aria-label="New class time">
          <option value="">Move to…</option>
          {BATCHES.filter((b) => b !== current).map((b) => (
            <option key={b} value={b}>
              {BATCH_LABELS[b]}
            </option>
          ))}
        </Select>
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why would you like to change? e.g. new work hours" maxLength={500} aria-label="Reason for changing batch" />
        <Button onClick={submit} loading={pending} disabled={!to}>
          <Repeat /> Request change
        </Button>
        {requests.length > 0 && (
          <ul className="mt-1 divide-y divide-line-2 text-sm">
            {requests.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                <span className="text-ink-2">
                  To {BATCH_LABELS[r.toTimeBatch]} · {shortDate(r.createdAt)}
                </span>
                <StatusPill tone={r.status === "approved" ? "ok" : r.status === "declined" ? "bad" : "warn"}>{r.status}</StatusPill>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-2 border-t border-dashed border-line pt-4">
          <p className="mb-2 text-sm font-semibold text-ink">Hybrid: in-person days</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="In-person days">
            {DAYS.map((d) => {
              const on = days.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setDays((x) => (on ? x.filter((y) => y !== d) : [...x, d]))}
                  className={cn("h-9 min-w-[52px] rounded-[10px] border-[1.5px] px-3 text-sm font-semibold pointer-coarse:h-11", on ? "border-brand bg-brand text-white" : "border-line text-ink-2 hover:border-brand")}
                >
                  {d}
                </button>
              );
            })}
          </div>
          <Button variant="outline" size="sm" className="mt-3" onClick={saveDays} loading={pending}>
            Save days
          </Button>
          {hybrid.updatedAt && <p className="mt-1 text-xs text-ink-3">Last saved {shortDate(hybrid.updatedAt)}</p>}
        </div>
      </div>
    </Panel>
  );
}
