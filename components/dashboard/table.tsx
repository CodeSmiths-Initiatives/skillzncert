"use client";

import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Table + filter helpers for the admin console. */

export function FilterBar({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2.5 border-b border-line-2 px-5 py-3.5">{children}</div>;
}

export function SearchField({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  return (
    <label className="relative flex min-w-[220px] flex-1 items-center">
      <Search aria-hidden className="pointer-events-none absolute left-3 size-4 text-ink-3" />
      <span className="sr-only">{label}</span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-[11px] border border-line bg-surface pl-9 pr-3 text-sm text-ink outline-none pointer-coarse:h-11 pointer-coarse:text-base placeholder:text-ink-3 focus:border-brand focus:ring-[3px] focus:ring-brand/15"
      />
    </label>
  );
}

export function FilterSelect({ value, onChange, label, children, className }: { value: string; onChange: (v: string) => void; label: string; children: React.ReactNode; className?: string }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn("select-chevron h-10 cursor-pointer appearance-none rounded-[11px] border border-line bg-surface pl-3 pr-9 text-sm text-ink outline-none pointer-coarse:h-11 pointer-coarse:text-base focus-visible:border-brand focus-visible:ring-[3px] focus-visible:ring-brand/20", className)}
    >
      {children}
    </select>
  );
}

export function Table({ head, children, minWidth = 720 }: { head: React.ReactNode[]; children: React.ReactNode; minWidth?: number }) {
  return (
    // Scroll box (design .tbl-wrap). `relative` keeps positioned content inside it (the sr-only
    // "Actions" header used to escape and widen the whole page); the first column stays pinned.
    <div className="relative overflow-x-auto overscroll-x-contain">
      <table className="w-full text-sm [&_td:first-child]:sticky [&_td:first-child]:left-0 [&_td:first-child]:z-[1] [&_td:first-child]:bg-surface [&_td:first-child]:shadow-[8px_0_12px_-10px_rgba(15,23,42,.3)] [&_th:first-child]:sticky [&_th:first-child]:left-0 [&_th:first-child]:z-[1] [&_th:first-child]:bg-surface max-sm:[&_td:first-child]:max-w-[44vw] max-sm:[&_td:first-child]:[overflow-wrap:anywhere]" style={{ minWidth }}>
        <thead>
          <tr className="border-b border-line-2 text-left text-xs font-bold uppercase tracking-[.5px] text-ink-3">
            {head.map((h, i) => (
              <th key={i} className="whitespace-nowrap px-5 py-3">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line-2">{children}</tbody>
      </table>
    </div>
  );
}

export function Pagination({ page, pageCount, total, onPage, label = "results" }: { page: number; pageCount: number; total: number; onPage: (p: number) => void; label?: string }) {
  if (total === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-2 px-5 py-3 text-sm text-ink-2">
      <span>
        Page {page} of {Math.max(1, pageCount)} · {total} {label}
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeft /> Previous
        </Button>
        <Button variant="outline" size="sm" onClick={() => onPage(page + 1)} disabled={page >= pageCount} aria-label="Next page">
          Next <ChevronRight />
        </Button>
      </div>
    </div>
  );
}
