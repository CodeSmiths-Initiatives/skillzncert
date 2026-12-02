"use client";

import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Hand-built charts (no dependency). Series colours come from --series-1/2, validated with
 * the dataviz palette checker for light and dark surfaces. Each chart has a legend, hover
 * tooltips (native <title>) and an accessible table.
 */

type Point = { label: string; a: number; b: number; tooltip?: string };

export function GroupedBars({ data, aLabel, bLabel, height = 200 }: { data: Point[]; aLabel: string; bLabel: string; height?: number }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b]));
  const step = 100 / Math.max(1, data.length);
  const barW = step * 0.28;
  const ticks = [0, 0.5, 1].map((t) => Math.round(max * t));
  const last = data[data.length - 1];

  return (
    <figure>
      <div className="mb-3 flex flex-wrap gap-4 text-xs text-ink-2" aria-hidden>
        <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-series-1" />{aLabel}</span>
        <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-series-2" />{bLabel}</span>
      </div>
      <div className="relative" style={{ height }}>
        {/* Recessive grid */}
        {ticks.map((t) => (
          <div key={t} className="absolute inset-x-0 flex items-center gap-2 text-[10.5px] text-ink-3" style={{ bottom: `${(t / max) * 100}%` }}>
            <span className="w-6 -translate-y-1/2 text-right">{t}</span>
            <span className="h-px flex-1 bg-line-2" />
          </div>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-y-0 left-8 right-0 h-full w-[calc(100%-2rem)]" role="img" aria-label={`${aLabel} and ${bLabel} by month`}>
          {data.map((d, i) => {
            const x = i * step + step / 2;
            const ha = (d.a / max) * 100;
            const hb = (d.b / max) * 100;
            return (
              <g key={d.label} className="group">
                <title>{d.tooltip ?? `${d.label}: ${aLabel} ${d.a}, ${bLabel} ${d.b}`}</title>
                <rect x={i * step} y={0} width={step} height={100} fill="transparent" />
                <rect x={x - barW - 0.6} y={100 - ha} width={barW} height={ha} rx={1.2} className="fill-series-1 transition-opacity group-hover:opacity-80" />
                <rect x={x + 0.6} y={100 - hb} width={barW} height={hb} rx={1.2} className="fill-series-2 transition-opacity group-hover:opacity-80" />
              </g>
            );
          })}
        </svg>
      </div>
      <div className="ml-8 mt-1.5 grid text-center text-[11px] text-ink-3" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }} aria-hidden>
        {data.map((d) => (
          <span key={d.label}>{d.label}</span>
        ))}
      </div>
      {last && (
        <figcaption className="mt-2 text-xs text-ink-2">
          This month: <b className="text-ink">{last.a}</b> {aLabel.toLowerCase()}, <b className="text-ink">{last.b}</b> {bLabel.toLowerCase()}.
        </figcaption>
      )}
      <table className="sr-only">
        <caption>{`${aLabel} and ${bLabel} by month`}</caption>
        <thead>
          <tr><th>Month</th><th>{aLabel}</th><th>{bLabel}</th></tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}><td>{d.label}</td><td>{d.a}</td><td>{d.b}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Payment status as a 100% bar with icon + label + count for each status (never colour alone). */
export function StatusBar({ paid, pending, overdue }: { paid: number; pending: number; overdue: number }) {
  const total = paid + pending + overdue;
  const parts = [
    { key: "Paid", value: paid, cls: "bg-brand", icon: CheckCircle2, ink: "text-brand-ink" },
    { key: "Pending", value: pending, cls: "bg-warn", icon: Clock, ink: "text-warn" },
    { key: "Overdue", value: overdue, cls: "bg-accent-red", icon: AlertTriangle, ink: "text-accent-red" },
  ];
  return (
    <div>
      <div className="flex h-3.5 gap-[2px] overflow-hidden rounded-full bg-line-2" role="img" aria-label={parts.map((p) => `${p.key} ${p.value}`).join(", ")}>
        {total > 0 &&
          parts.filter((p) => p.value > 0).map((p) => (
            <div key={p.key} className={cn("h-full first:rounded-l-full last:rounded-r-full", p.cls)} style={{ width: `${(p.value / total) * 100}%` }} title={`${p.key}: ${p.value}`} />
          ))}
      </div>
      <ul className="mt-4 grid grid-cols-3 gap-3">
        {parts.map(({ key, value, icon: Icon, ink }) => (
          <li key={key} className="rounded-xl border border-line-2 p-3">
            <span className={cn("flex items-center gap-1.5 text-xs font-semibold", ink)}>
              <Icon className="size-3.5" aria-hidden /> {key}
            </span>
            <b className="mt-1 block text-lg text-ink">{value}</b>
            <span className="text-xs text-ink-3">{total ? Math.round((value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
