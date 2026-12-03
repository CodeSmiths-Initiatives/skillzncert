"use client";

import { useCallback, useEffect, useState } from "react";
import { getAllEnrollments } from "@/actions/enrollment/get-all-enrollments.actions";
import type { EnrolleeData, EnrollmentDashboardCounts, EnrollmentPagination } from "@/lib/services/enrollment.service";

/**
 * Enrollees: the logic from the old EnrolleesSection, unchanged — server-side paging,
 * debounced search (400ms), batch and payment filters, counts.
 */
export type PaymentFilter = "all" | "paid" | "pending";
const PAGE_SIZE = 10;
const emptyPagination: EnrollmentPagination = { page: 1, pageSize: PAGE_SIZE, pageCount: 0, total: 0 };
const emptyCounts: EnrollmentDashboardCounts = { total: 0, completed: 0, inProgress: 0, activeBatches: 0 };

export function useEnrollees() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [batch, setBatch] = useState("all");
  const [payment, setPayment] = useState<PaymentFilter>("all");
  const [enrollees, setEnrollees] = useState<EnrolleeData[]>([]);
  const [pagination, setPagination] = useState(emptyPagination);
  const [counts, setCounts] = useState(emptyCounts);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(search.trim()), 400);
    return () => window.clearTimeout(t);
  }, [search]);

  const fetchPage = useCallback(
    async (page = 1, mode: "main" | "refresh" | "quiet" = "quiet") => {
      if (mode === "main") setLoading(true);
      if (mode === "refresh") setRefreshing(true);
      setError(null);
      try {
        const r = await getAllEnrollments({ page, pageSize: PAGE_SIZE, search: debounced, batch, paymentStatus: payment });
        if (!r.success) throw new Error("load");
        setEnrollees(r.data);
        setPagination(r.pagination);
        setCounts(r.counts);
      } catch {
        setEnrollees([]);
        setPagination(emptyPagination);
        setCounts(emptyCounts);
        setError("We couldn't load enrollees. Check your connection and try again.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [batch, debounced, payment]
  );

  useEffect(() => {
    void fetchPage(1, "main");
  }, [fetchPage]);

  const goTo = (page: number) => {
    if (page < 1 || page > pagination.pageCount || page === pagination.page) return;
    void fetchPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return {
    search,
    setSearch,
    batch,
    setBatch,
    payment,
    setPayment,
    reset: () => {
      setSearch("");
      setBatch("all");
      setPayment("all");
    },
    enrollees,
    pagination,
    counts,
    loading,
    refreshing,
    error,
    refresh: () => fetchPage(pagination.page || 1, "refresh"),
    goTo,
  };
}
