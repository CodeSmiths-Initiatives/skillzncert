import { AlertCircle, Loader2, RefreshCw, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Shared building blocks for the restyled dashboard (student portal design, s-home). */

export function PageHeader({ title, sub, actions }: { title: string; sub?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[26px] font-bold tracking-[-.6px] text-ink">{title}</h1>
        {sub && <p className="mt-1 text-ink-2">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2.5 print:hidden">{actions}</div>}
    </div>
  );
}

export function Panel({
  title,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("rounded-card border border-line bg-surface shadow-soft", className)}>
      {(title || action) && (
        <div className="flex flex-wrap items-center gap-3 border-b border-line-2 px-5 py-4">
          {title && <h2 className="text-[15px] font-bold text-ink">{title}</h2>}
          {action && <div className="ml-auto max-w-full print:hidden">{action}</div>}
        </div>
      )}
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

export function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  tone = "brand",
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon: LucideIcon;
  tone?: "brand" | "red" | "warn" | "violet";
}) {
  const tones = {
    brand: "bg-brand-soft text-brand-ink",
    red: "bg-accent-red-soft text-accent-red",
    warn: "bg-warn-soft text-warn",
    violet: "bg-violet-soft text-violet",
  };
  return (
    // Narrow tiles (two per row on phones, design .dkpis) stack the icon above the value
    <div className="@container rounded-card border border-line bg-surface p-[18px] shadow-soft max-sm:p-3.5">
      <div className="flex items-start gap-3.5 @max-[13rem]:flex-col @max-[13rem]:gap-2.5">
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-[13px] @max-[13rem]:size-9 @max-[13rem]:rounded-[11px]", tones[tone])}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 max-w-full">
          <p className="text-[12.5px] font-semibold text-ink-3">{label}</p>
          <p className="truncate text-xl font-bold tracking-[-.4px] text-ink @max-[13rem]:text-[17px]">{value}</p>
          {hint && <p className="mt-0.5 text-xs text-ink-3">{hint}</p>}
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: LucideIcon;
  title: string;
  text?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <span className="mb-3 grid size-14 place-items-center rounded-full bg-brand-soft text-brand-ink">
        <Icon className="size-6" />
      </span>
      <p className="font-bold text-ink">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-ink-2">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SectionError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center px-4 py-10 text-center">
      <span className="mb-3 grid size-14 place-items-center rounded-full bg-accent-red-soft text-accent-red">
        <AlertCircle className="size-6" />
      </span>
      <p className="font-bold text-ink">Something went wrong</p>
      <p className="mt-1 max-w-sm text-sm text-ink-2">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          <RefreshCw /> Try again
        </Button>
      )}
    </div>
  );
}

export function LoadingBlock({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-12 text-ink-3">
      <Loader2 className="size-5 animate-spin" aria-hidden />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function StatusPill({ tone, children }: { tone: "ok" | "warn" | "bad" | "neutral" | "info"; children: React.ReactNode }) {
  const tones = {
    ok: "bg-brand-soft text-brand-ink",
    warn: "bg-warn-soft text-warn",
    bad: "bg-accent-red-soft text-accent-red",
    neutral: "bg-line-2 text-ink-2",
    info: "bg-violet-soft text-violet",
  };
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[tone])}>{children}</span>;
}

/** "Not enabled" notice for mock sections' write actions when something goes wrong. */
export function MockBadge() {
  return (
    <span title="Preview data — not saved to the server yet" className="rounded-md bg-violet-soft px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-[.4px] text-violet">
      Preview
    </span>
  );
}
