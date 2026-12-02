"use client";

import { useCallback, useEffect, useState } from "react";
import { getOverviewChartsAction, type OverviewCharts } from "@/actions/admin/admin.actions";
import { getRecentActivityAction } from "@/actions/audit/audit.actions";
import { getBatchStatisticsAction } from "@/actions/batch/batch.actions";
import { getDashboardMetricsAction } from "@/actions/dashboard/get-metrics.actions";
import type { DashboardTopMetrics } from "@/lib/services/dashboard.service";
import type { RecentActivity } from "@/lib/types/audit.types";

/**
 * Admin overview: the admin half of the old OverviewSection (metrics + recent activity,
 * same actions), plus the charts, plan breakdown and batch statistics.
 */
type Part<T> = { data: T | null; error: string | null; loading: boolean };
const loading = <T,>(): Part<T> => ({ data: null, error: null, loading: true });
const FAILED = "We couldn't load this. Check your connection and try again.";

export function useAdminOverview() {
  const [metrics, setMetrics] = useState<Part<DashboardTopMetrics>>(loading);
  const [charts, setCharts] = useState<Part<OverviewCharts>>(loading);
  const [activity, setActivity] = useState<Part<RecentActivity[]>>(loading);
  const [batches, setBatches] = useState<Part<Record<string, number>>>(loading);

  const load = useCallback(async () => {
    setMetrics(loading);
    setCharts(loading);
    setActivity(loading);
    setBatches(loading);
    const [m, c, a, b] = await Promise.allSettled([
      getDashboardMetricsAction(),
      getOverviewChartsAction(),
      getRecentActivityAction(8, true),
      getBatchStatisticsAction(),
    ]);
    setMetrics(m.status === "fulfilled" && m.value.success ? { data: m.value.data, error: null, loading: false } : { data: null, error: FAILED, loading: false });
    setCharts(c.status === "fulfilled" && c.value.ok ? { data: c.value.data, error: null, loading: false } : { data: null, error: FAILED, loading: false });
    setActivity(a.status === "fulfilled" && a.value.success ? { data: a.value.data, error: null, loading: false } : { data: null, error: FAILED, loading: false });
    setBatches(
      b.status === "fulfilled" && b.value.success && "data" in b.value && b.value.data
        ? { data: b.value.data.byBatch, error: null, loading: false }
        : { data: null, error: FAILED, loading: false }
    );
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load
    void load();
  }, [load]);

  return { metrics, charts, activity, batches, reload: load };
}
