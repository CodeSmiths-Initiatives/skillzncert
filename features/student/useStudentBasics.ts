"use client";

import { useCallback, useEffect, useState } from "react";
import { getEnrollmentAction } from "@/actions/enrollment/get-enrollment.actions";
import { getAllSchedulesAction } from "@/actions/schedule/schedule.actions";
import type { EnrollmentData } from "@/lib/services/enrollment.service";
import type { BatchType, DaySchedule } from "@/lib/types/schedule.types";

/**
 * Enrollment + timetables for the signed-in student (same server actions the old
 * Overview/Profile sections used; both are scoped to the user on the server).
 */
export function useEnrollment() {
  const [enrollment, setEnrollment] = useState<EnrollmentData | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "none" | "error">("loading");

  const load = useCallback(async () => {
    setState("loading");
    try {
      const res = await getEnrollmentAction();
      if (res.success && res.data) {
        setEnrollment(res.data);
        setState("ready");
      } else if (res.message === "No enrollment found") {
        setEnrollment(null);
        setState("none");
      } else {
        setState("error");
      }
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load
    void load();
  }, [load]);

  return { enrollment, state, reload: load };
}

export function useTimetables() {
  const [timetables, setTimetables] = useState<Partial<Record<BatchType, DaySchedule[]>>>({});
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  const load = useCallback(async () => {
    setState("loading");
    try {
      const res = await getAllSchedulesAction();
      if (!res.success || !res.data) throw new Error("schedules");
      const map: Partial<Record<BatchType, DaySchedule[]>> = {};
      for (const [batch, value] of Object.entries(res.data as Record<string, { schedule: DaySchedule[] }>)) {
        map[batch as BatchType] = value.schedule;
      }
      setTimetables(map);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { timetables, state, reload: load };
}
