"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, CreditCard, FileText, User, Calendar, Settings2 } from "lucide-react";
import { getAuditLogsAction } from "@/actions/audit/audit.actions";
import { EmptyState, LoadingBlock, PageHeader, Panel, SectionError, StatusPill } from "@/components/dashboard/ui";
import { FilterBar, FilterSelect, Pagination, SearchField } from "@/components/dashboard/table";
import type { AuditAction, AuditEntityType, AuditLogResponse, AuditSeverity } from "@/lib/types/audit.types";
import { cn } from "@/lib/utils";

const ICONS: Record<AuditEntityType, typeof Activity> = {
  payment: CreditCard,
  enrollment: FileText,
  user: User,
  schedule: Calendar,
  batch: Calendar,
  system: Settings2,
};

/** Activity log (real audit logs, admin only). Search + filters + paging on the server. */
function useActivityLog() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [action, setAction] = useState<AuditAction | "">("");
  const [entityType, setEntityType] = useState<AuditEntityType | "">("");
  const [severity, setSeverity] = useState<AuditSeverity | "">("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AuditLogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await getAuditLogsAction({
        page,
        pageSize: 25,
        search: debounced || undefined,
        action: action || undefined,
        entityType: entityType || undefined,
        severity: severity || undefined,
      });
      if (!r.success || !r.data) throw new Error("load");
      setData(r.data);
    } catch {
      setError("We couldn't load the activity log. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [page, debounced, action, entityType, severity]);

  useEffect(() => {
    void load();
  }, [load]);

  const withReset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };

  return {
    search,
    setSearch: withReset(setSearch),
    action,
    setAction: withReset(setAction),
    entityType,
    setEntityType: withReset(setEntityType),
    severity,
    setSeverity: withReset(setSeverity),
    page,
    setPage,
    data,
    loading,
    error,
    reload: load,
  };
}

export function ActivityLog() {
  const a = useActivityLog();
  const logs = a.data?.data ?? [];

  return (
    <div>
      <PageHeader title="Activity log" sub="Payments, enrolments, schedule changes and other events." />
      <Panel bodyClassName="p-0">
        <FilterBar>
          <SearchField label="Search activity" placeholder="Search activity…" value={a.search} onChange={a.setSearch} />
          <FilterSelect label="Event" value={a.action} onChange={(v) => a.setAction(v as AuditAction | "")}>
            <option value="">All events</option>
            <option value="payment_completed">Payment completed</option>
            <option value="enrollment_created">Enrolment created</option>
            <option value="enrollment_updated">Enrolment updated</option>
            <option value="schedule_updated">Schedule updated</option>
            <option value="update">Other updates</option>
          </FilterSelect>
          <FilterSelect label="Area" value={a.entityType} onChange={(v) => a.setEntityType(v as AuditEntityType | "")}>
            <option value="">All areas</option>
            <option value="payment">Payments</option>
            <option value="enrollment">Enrolments</option>
            <option value="schedule">Schedule</option>
            <option value="user">Users</option>
          </FilterSelect>
          <FilterSelect label="Severity" value={a.severity} onChange={(v) => a.setSeverity(v as AuditSeverity | "")}>
            <option value="">All severities</option>
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="error">Error</option>
            <option value="critical">Critical</option>
          </FilterSelect>
        </FilterBar>
        {a.loading && !a.data ? (
          <LoadingBlock label="Loading activity…" />
        ) : a.error ? (
          <SectionError message={a.error} onRetry={a.reload} />
        ) : logs.length === 0 ? (
          <EmptyState icon={Activity} title="No activity found" text="Try a different search or filter." />
        ) : (
          <>
            <ol className={cn("divide-y divide-line-2", a.loading && "opacity-60")}>
              {logs.map((log, i) => {
                const Icon = ICONS[log.entityType] ?? Activity;
                return (
                  <li key={log.documentId ?? i} className="flex gap-3 px-5 py-3.5">
                    <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-[11px] bg-brand-soft text-brand-ink"><Icon className="size-4" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-ink">{log.description}</p>
                      <p className="mt-0.5 text-xs text-ink-3">
                        {log.userName ?? "System"} · {log.createdAt ? new Date(log.createdAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"}
                      </p>
                    </div>
                    {log.severity !== "info" && (
                      <StatusPill tone={log.severity === "warning" ? "warn" : "bad"}>{log.severity}</StatusPill>
                    )}
                  </li>
                );
              })}
            </ol>
            <Pagination page={a.data!.meta.pagination.page} pageCount={a.data!.meta.pagination.pageCount} total={a.data!.meta.pagination.total} onPage={a.setPage} label="events" />
          </>
        )}
      </Panel>
    </div>
  );
}
