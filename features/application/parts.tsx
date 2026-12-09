"use client";

import { useEffect, useId, useState } from "react";
import { Check, FileText, Trash2, Upload, type LucideIcon } from "lucide-react";
import { fieldBase } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/* ---------- Field: label + control + message (.fg) ---------- */
export function Field({
  label,
  required,
  optional,
  error,
  hint,
  full,
  htmlFor,
  extra,
  children,
}: {
  label: React.ReactNode;
  required?: boolean;
  optional?: boolean;
  error?: string;
  hint?: React.ReactNode;
  full?: boolean;
  htmlFor?: string;
  extra?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("group/field flex min-w-0 flex-col gap-[7px]", full && "sm:col-span-2")} data-state={error ? "error" : undefined}>
      <div className="flex items-baseline gap-1">
        <label htmlFor={htmlFor} className="text-[12.5px] font-semibold text-ink-2">
          {label}
          {required && <span className="ml-0.5 text-accent-red">*</span>}
          {optional && <span className="ml-1 font-normal text-ink-3">(optional)</span>}
        </label>
        {extra && <span className="ml-auto">{extra}</span>}
      </div>
      {children}
      {hint && !error && <span className="text-xs text-ink-3">{hint}</span>}
      {error && (
        <span role="alert" className="text-xs font-medium text-accent-red">
          {error}
        </span>
      )}
    </div>
  );
}

const ctlInput = cn(fieldBase, "h-12 pl-[42px]");

export function IconInput({ icon: Icon, className, ...props }: React.ComponentProps<"input"> & { icon: LucideIcon }) {
  return (
    <div className="relative flex items-center">
      <Icon aria-hidden className="pointer-events-none absolute left-3.5 size-[17px] text-ink-3" />
      <input className={cn(ctlInput, "group-data-[state=error]/field:bg-[#fff7f7] dark:group-data-[state=error]/field:bg-accent-red-soft", className)} {...props} />
    </div>
  );
}

export function IconSelect({ icon: Icon, className, children, ...props }: React.ComponentProps<"select"> & { icon: LucideIcon }) {
  return (
    <div className="relative flex items-center">
      <Icon aria-hidden className="pointer-events-none absolute left-3.5 z-10 size-[17px] text-ink-3" />
      <select className={cn(ctlInput, "select-chevron cursor-pointer appearance-none pr-10", className)} {...props}>
        {children}
      </select>
    </div>
  );
}

/* ---------- Section header (.fsec) ---------- */
export function Section({ icon: Icon, title, sub, first }: { icon: LucideIcon; title: string; sub: string; first?: boolean }) {
  return (
    <div className={cn("flex items-center gap-3 sm:col-span-2", !first && "mt-1 border-t border-dashed border-line pt-5")}>
      <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-brand-soft text-brand-ink">
        <Icon className="size-4" />
      </span>
      <div>
        <b className="block text-sm text-ink">{title}</b>
        <small className="text-xs text-ink-3">{sub}</small>
      </div>
    </div>
  );
}

/* ---------- Choice cards (.seg2) ---------- */
export function ChoiceCards<T extends string>({
  name,
  value,
  options,
  onChange,
  columns = 2,
  invalid,
}: {
  name: string;
  value: T | "";
  options: { value: T; label: React.ReactNode; hint?: React.ReactNode }[];
  onChange: (v: T) => void;
  columns?: 2 | 3;
  invalid?: boolean;
}) {
  return (
    <div role="radiogroup" className={cn("grid gap-3", columns === 3 ? "md:grid-cols-3" : "sm:grid-cols-2")}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <label key={o.value} className="cursor-pointer">
            <input type="radio" name={name} value={o.value} checked={on} onChange={() => onChange(o.value)} className="peer sr-only" />
            <span
              className={cn(
                "grid grid-cols-[auto_1fr] items-center gap-x-3 rounded-[14px] border-[1.5px] bg-surface px-4 py-3.5 transition peer-focus-visible:ring-[3px] peer-focus-visible:ring-brand/25",
                on ? "border-brand bg-brand-soft shadow-[0_0_0_4px_rgba(26,92,99,.1)]" : invalid ? "border-accent-red" : "border-line hover:border-[#b8d3d5]"
              )}
            >
              <i
                aria-hidden
                className={cn(
                  "row-span-2 grid size-[22px] place-items-center rounded-full border-2 transition",
                  on ? "border-brand bg-brand text-white" : "border-[#cbd5e1] text-transparent"
                )}
              >
                <Check className="size-3.5" strokeWidth={3} />
              </i>
              <b className={cn("text-sm", on ? "text-brand-dark dark:text-brand-ink" : "text-ink")}>{o.label}</b>
              {o.hint && <small className={cn("text-xs", on ? "text-ink-2" : "text-ink-3")}>{o.hint}</small>}
            </span>
          </label>
        );
      })}
    </div>
  );
}

/* ---------- File drop (.drop) ---------- */
export function FileDrop({
  file,
  accept,
  hint,
  onFile,
  invalid,
  label,
  busy,
}: {
  file: File | null;
  accept: string;
  hint: string;
  onFile: (file: File | null) => void;
  invalid?: boolean;
  label: string;
  /** Compressing the picked photo. */
  busy?: boolean;
}) {
  const id = useId();
  const [over, setOver] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!file || !file.type.startsWith("image/")) {
      setPreview(null); // eslint-disable-line react-hooks/set-state-in-effect -- derived from the file prop
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) onFile(f);
      }}
      className={cn(
        "relative flex min-h-[210px] flex-col items-center justify-center gap-2 rounded-2xl border-2 bg-surface-2 text-center transition",
        file ? "border-solid border-brand p-3.5" : "border-dashed p-6",
        over ? "border-brand bg-brand-soft" : invalid ? "border-accent-red bg-[#fff7f7] dark:bg-accent-red-soft" : !file && "border-[#cfe1e3] hover:border-brand hover:bg-brand-soft"
      )}
    >
      <input
        id={id}
        type="file"
        accept={accept}
        className="peer absolute inset-0 cursor-pointer opacity-0"
        aria-label={file ? `Replace ${label}` : `Upload ${label}`}
        onChange={(e) => {
          onFile(e.target.files?.[0] ?? null);
          e.target.value = ""; // allow re-selecting the same file
        }}
      />
      {busy ? (
        <span role="status" className="flex items-center gap-2 text-[13px] font-semibold text-brand-dark dark:text-brand-ink">
          <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />
          Preparing your photo…
        </span>
      ) : file ? (
        <>
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
            <img src={preview} alt={`${label} preview`} className="max-h-[170px] w-full rounded-[10px] object-contain" />
          ) : (
            <FileText aria-hidden className="size-12 text-brand" />
          )}
          <span className="flex max-w-full items-center gap-2 truncate text-[12.5px] font-semibold text-brand-dark dark:text-brand-ink">
            <Check aria-hidden className="size-4 shrink-0" />
            <span className="truncate">{file.name}</span>
            <span className="font-normal text-ink-3">· {(file.size / 1024).toFixed(0)} KB</span>
          </span>
          <button
            type="button"
            onClick={() => onFile(null)}
            aria-label={`Remove ${label}`}
            className="absolute right-2.5 top-2.5 z-10 grid size-[30px] place-items-center pointer-coarse:size-11 rounded-[9px] border border-line bg-surface text-accent-red hover:bg-accent-red-soft"
          >
            <Trash2 className="size-4" />
          </button>
        </>
      ) : (
        <>
          <div className="mb-1 grid size-[52px] place-items-center rounded-[14px] border border-line bg-surface text-brand">
            <Upload className="size-6" />
          </div>
          <b className="text-sm text-ink">
            <span className="pointer-coarse:hidden">Click or drag to upload</span>
            <span className="hidden pointer-coarse:inline">Tap to choose a photo</span>
          </b>
          <small className="text-xs text-ink-3">{hint}</small>
        </>
      )}
      <span className="pointer-events-none absolute inset-0 rounded-2xl peer-focus-visible:ring-[3px] peer-focus-visible:ring-brand/30" />
    </div>
  );
}

/* ---------- Step card (.form-card) ---------- */
export function StepCard({
  icon: Icon,
  title,
  sub,
  step,
  footer,
  children,
}: {
  icon: LucideIcon;
  title: string;
  sub: React.ReactNode;
  step: number;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-card border border-line bg-surface shadow-soft" aria-labelledby={`step-${step}-title`}>
      <div aria-hidden className="brand-stripe h-1" />
      <div className="flex items-start gap-3.5 border-b border-line px-5 pb-[18px] pt-6 sm:px-7">
        <span className="grid size-[46px] shrink-0 place-items-center rounded-[13px] bg-brand-soft text-brand-ink">
          <Icon className="size-[22px]" />
        </span>
        <div className="min-w-0">
          <h2 id={`step-${step}-title`} className="text-xl font-bold tracking-[-.4px] text-ink">
            {title}
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-3">{sub}</p>
        </div>
        <span className="ml-auto shrink-0 rounded-full bg-line-2 px-2.5 py-1 text-xs font-bold text-ink-3">Step {step} of 4</span>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-1.5 px-5 sm:px-7" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <i
            key={i}
            className={cn(
              "h-[5px] rounded-full",
              i > step ? "bg-line-2" : i === 4 ? "bg-gradient-to-r from-[#e05a5a] to-accent-red" : "bg-gradient-to-r from-[#3a8a92] to-brand"
            )}
          />
        ))}
      </div>
      {children}
      <div className="flex flex-wrap items-center gap-3 border-t border-line bg-surface-2 px-5 py-[18px] sm:px-7">{footer}</div>
    </section>
  );
}
