"use client";

import { useEffect, useMemo, useState } from "react";
import { getMyIndividualScheduleAction } from "@/actions/student/student.actions";
import { NEW_FEATURES_ENABLED } from "@/lib/config/features";
import { individualStatus, modesOf, resolveWeek, toDaySchedule, type IndividualSchedule } from "@/lib/schedule/individual";
import { BATCH_LABELS, type BatchType } from "@/lib/types/schedule.types";
import { useTimetables } from "../useStudentBasics";

const KEY = "snc-time-batch";
const BATCHES: BatchType[] = ["morning", "noon", "evening"];

/**
 * The student's classes, used by both Overview and Class schedule so they always agree:
 * the personal schedule on the days it applies (from/until, its own off days), the chosen batch
 * timetable otherwise. The batch choice is remembered on this device.
 */
export function useClassWeek() {
  const { timetables, state, reload } = useTimetables();
  const [timeBatch, setTimeBatchState] = useState<BatchType>("morning");
  const [personal, setPersonal] = useState<IndividualSchedule | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only storage, read after hydration
    if (saved && (BATCHES as string[]).includes(saved)) setTimeBatchState(saved as BatchType);
    if (NEW_FEATURES_ENABLED) void getMyIndividualScheduleAction().then((r) => r.ok && setPersonal(r.data));
  }, []);

  const setTimeBatch = (b: BatchType) => {
    setTimeBatchState(b);
    try {
      window.localStorage.setItem(KEY, b);
    } catch {
      /* private mode: choice just isn't remembered */
    }
  };

  const week = useMemo(() => resolveWeek(personal, timetables[timeBatch]), [personal, timetables, timeBatch]);
  const status = personal ? individualStatus(personal) : null;
  const active = !!personal && status?.state === "active";

  return {
    state,
    reload,
    timeBatch,
    setTimeBatch,
    personal,
    personalStatus: status,
    week,
    /** Any day this week comes from the personal schedule. */
    personalThisWeek: week.personalDays.length > 0,
    /** Calendar export: the personal schedule (with its period) while active, else the batch. */
    calendar: active
      ? {
          schedule: toDaySchedule(personal!.days),
          modes: modesOf(personal!.days),
          period: { from: personal!.from, until: personal!.until },
          title: "Skillz'n'Cert class (Personal schedule)",
          file: "skillzncert-personal-classes.ics",
        }
      : {
          schedule: timetables[timeBatch] ?? null,
          modes: undefined,
          period: undefined,
          title: `Skillz'n'Cert class (${BATCH_LABELS[timeBatch]})`,
          file: `skillzncert-${timeBatch}-classes.ics`,
        },
  };
}
