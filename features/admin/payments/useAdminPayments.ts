"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getAllEnrollments } from "@/actions/enrollment/get-all-enrollments.actions";
import { getAdminPaymentDues } from "@/actions/payment/payment-dues.actions";
import { getAllPayments } from "@/actions/payment/get-payments.actions";
import type { EnrolleeData } from "@/lib/services/enrollment.service";
import type { PaymentDueData } from "@/lib/services/payment-due.service";
import type { PaymentData } from "@/lib/services/payment.service";

/**
 * Admin payments: the logic from the old AdminPaymentsSection, unchanged —
 * loads all payments + dues + enrollees (known performance issue, see BACKEND_TODO.md),
 * merges them into records, filters and paginates in the browser.
 */
export type PaymentStatus = "completed" | "pending" | "overdue" | "cancelled";
export type StatusFilter = "all" | PaymentStatus;

export type AdminPaymentRecord = {
  key: string;
  source: "payment" | "due";
  status: PaymentStatus;
  payment?: PaymentData;
  due?: PaymentDueData;
  amount: number;
  studentName: string;
  studentEmail: string;
  planName: string;
  reference: string;
  paymentDate: string;
  dueDate: string;
};

export const PAGE_SIZE = 10;
export const emptyFilters = { status: "all" as StatusFilter, search: "", plan: "all", dateFrom: "", dateTo: "" };

function studentNameOf(record: { enrollment?: { firstName?: string; lastName?: string }; emailAddress?: string }) {
  const full = [record.enrollment?.firstName, record.enrollment?.lastName].filter(Boolean).join(" ").trim();
  return full || record.emailAddress || "Student";
}

function enrolleeName(e?: EnrolleeData) {
  return e ? [e.firstName, e.lastName].filter(Boolean).join(" ").trim() : "";
}

export function recordDate(r: AdminPaymentRecord) {
  return r.paymentDate || r.dueDate || "";
}

function inRange(r: AdminPaymentRecord, from: string, to: string) {
  const raw = recordDate(r);
  if (!raw) return !from && !to;
  const t = new Date(raw).getTime();
  if (Number.isNaN(t)) return false;
  if (from && t < new Date(from).setHours(0, 0, 0, 0)) return false;
  if (to && t > new Date(to).setHours(23, 59, 59, 999)) return false;
  return true;
}

function mapRecords(payments: PaymentData[], dues: PaymentDueData[], enrollees: EnrolleeData[]): AdminPaymentRecord[] {
  const byId = new Map<string, EnrolleeData>();
  const byEmail = new Map<string, EnrolleeData>();
  enrollees.forEach((e) => {
    if (e.documentId) byId.set(e.documentId, e);
    const email = (e.email || e.user?.email || "").toLowerCase();
    if (email) byEmail.set(email, e);
  });

  const completed: AdminPaymentRecord[] = payments.map((p) => {
    const e = byId.get(p.enrollmentDocumentId) || byEmail.get((p.emailAddress || "").toLowerCase());
    return {
      key: `payment-${p.documentId || p.id}`,
      source: "payment",
      status: "completed",
      payment: p,
      amount: Number(p.amount || 0),
      studentName: enrolleeName(e) || studentNameOf(p),
      studentEmail: p.emailAddress || e?.email || e?.user?.email || "N/A",
      planName: p.planName || e?.planName || "",
      reference: p.reference || p.documentId || "",
      paymentDate: p.paymentDate,
      dueDate: p.nextPaymentDate || "",
    };
  });

  const open: AdminPaymentRecord[] = dues
    .filter((d) => d.status !== "paid")
    .map((d) => {
      const e = byId.get(d.enrollmentDocumentId) || byEmail.get((d.emailAddress || "").toLowerCase());
      return {
        key: `due-${d.documentId || d.id}`,
        source: "due",
        status: d.status === "overdue" || d.status === "cancelled" ? d.status : "pending",
        due: d,
        amount: Number(d.dueAmount || 0) / 100,
        studentName: enrolleeName(e) || studentNameOf(d),
        studentEmail: d.emailAddress || e?.email || e?.user?.email || "N/A",
        planName: d.planName || e?.planName || "",
        reference: d.paymentReference || d.paymentDocumentId || d.documentId || "",
        paymentDate: d.paidDate || "",
        dueDate: d.dueDate,
      };
    });

  return [...completed, ...open].sort((a, b) => (new Date(recordDate(b)).getTime() || 0) - (new Date(recordDate(a)).getTime() || 0));
}

export function useAdminPayments() {
  const [records, setRecords] = useState<AdminPaymentRecord[]>([]);
  const [filters, setFiltersState] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (mode: "initial" | "refresh" = "initial") => {
    if (mode === "initial") setLoading(true);
    else setRefreshing(true);
    setError("");
    try {
      const [p, d, e] = await Promise.all([getAllPayments(), getAdminPaymentDues(), getAllEnrollments({ page: 1, pageSize: 100 })]);
      if (!p.success || !d.success || !e.success) throw new Error("load");
      setRecords(mapRecords(p.data, d.data, e.data));
    } catch {
      setRecords([]);
      setError("We couldn't load payments. Check your connection and try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load("initial");
  }, [load]);

  const setFilters = (f: Partial<typeof emptyFilters>) => {
    setFiltersState((x) => ({ ...x, ...f }));
    setPage(1);
  };

  const analytics = useMemo(() => {
    const by = (s: PaymentStatus) => records.filter((r) => r.status === s);
    const sum = (rs: AdminPaymentRecord[]) => rs.reduce((t, r) => t + r.amount, 0);
    return {
      completedCount: by("completed").length,
      completedRevenue: sum(by("completed")),
      pendingCount: by("pending").length,
      pendingAmount: sum(by("pending")),
      overdueCount: by("overdue").length,
      overdueAmount: sum(by("overdue")),
    };
  }, [records]);

  const planOptions = useMemo(
    () => Array.from(new Set(records.map((r) => r.planName).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [records]
  );

  const filtered = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return records.filter((r) => {
      if (filters.status !== "all" && r.status !== filters.status) return false;
      if (filters.plan !== "all" && r.planName !== filters.plan) return false;
      if (!inRange(r, filters.dateFrom, filters.dateTo)) return false;
      return !q || [r.studentName, r.studentEmail, r.planName, r.reference].join(" ").toLowerCase().includes(q);
    });
  }, [filters, records]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return {
    records,
    rows,
    filtered,
    filters,
    setFilters,
    resetFilters: () => setFilters(emptyFilters),
    page: safePage,
    pageCount,
    setPage,
    loading,
    refreshing,
    error,
    refresh: () => load("refresh"),
    analytics,
    planOptions,
  };
}
