"use client";

import { useId, useState } from "react";
import { Check, Eye, EyeOff, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type AuthFieldProps = Omit<React.ComponentProps<"input">, "placeholder"> & {
  label: string;
  icon: LucideIcon;
  /** Readable message; shown under the field and marks it invalid. */
  error?: string;
  /** Shows the green tick. */
  valid?: boolean;
  /** Adds a show/hide toggle (use with type="password"). */
  revealable?: boolean;
  children?: React.ReactNode;
};

/** Floating-label input with leading icon, from the student portal auth design (.fg.fx). */
export function AuthField({
  label,
  icon: Icon,
  error,
  valid,
  revealable,
  type = "text",
  id,
  className,
  children,
  ...props
}: AuthFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const msgId = `${inputId}-msg`;
  const [shown, setShown] = useState(false);
  const state = error ? "error" : valid ? "valid" : undefined;

  return (
    <div className={cn("group/field flex flex-col gap-[7px]", className)} data-state={state}>
      <div className="group/ctl relative flex items-center">
        <Icon
          aria-hidden
          className="pointer-events-none absolute left-4 z-10 size-[18px] text-ink-3 transition group-focus-within/ctl:text-brand group-data-[state=error]/field:text-accent-red"
        />
        <input
          id={inputId}
          type={revealable && shown ? "text" : type}
          placeholder=" "
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? msgId : undefined}
          className={cn(
            "peer h-[58px] w-full rounded-[14px] border-[1.5px] border-transparent bg-[#f3f6f7] pb-1.5 pl-[46px] pr-3.5 pt-[22px] text-[15px] font-medium max-sm:text-base pointer-coarse:text-base text-ink outline-none transition",
            "hover:bg-[#edf2f3] focus:border-brand focus:bg-surface focus:shadow-[0_0_0_4px_rgba(26,92,99,.12)]",
            "group-data-[state=error]/field:border-accent-red group-data-[state=error]/field:bg-[#fff7f7] group-data-[state=error]/field:shadow-[0_0_0_4px_rgba(200,30,30,.08)]",
            revealable && "pr-[50px] pointer-coarse:pr-[56px]",
            valid && revealable && "pr-[84px] pointer-coarse:pr-[90px]",
            valid && !revealable && "pr-12"
          )}
          {...props}
        />
        <label
          htmlFor={inputId}
          className={cn(
            "pointer-events-none absolute left-[46px] top-1/2 -translate-y-1/2 whitespace-nowrap text-[14.5px] font-medium text-[#8a96a8] transition-all duration-150",
            "peer-focus:top-4 peer-focus:text-[10.5px] peer-focus:font-bold peer-focus:uppercase peer-focus:tracking-[.6px] peer-focus:text-brand-dark",
            "peer-[:not(:placeholder-shown)]:top-4 peer-[:not(:placeholder-shown)]:text-[10.5px] peer-[:not(:placeholder-shown)]:font-bold peer-[:not(:placeholder-shown)]:uppercase peer-[:not(:placeholder-shown)]:tracking-[.6px] peer-[:not(:placeholder-shown)]:text-brand-dark",
            "group-data-[state=error]/field:text-accent-red"
          )}
        >
          {label}
        </label>
        {valid && (
          <span
            aria-hidden
            className={cn(
              "pointer-events-none absolute grid size-[22px] place-items-center rounded-full bg-brand text-white",
              revealable ? "right-[50px] pointer-coarse:right-[56px]" : "right-3.5"
            )}
          >
            <Check className="size-3" strokeWidth={3.5} />
          </span>
        )}
        {revealable && (
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-label={shown ? "Hide password" : "Show password"}
            aria-pressed={shown}
            className="absolute right-2.5 grid size-9 place-items-center pointer-coarse:right-1.5 pointer-coarse:size-11 rounded-[9px] text-ink-3 transition hover:bg-hover hover:text-ink"
          >
            {shown ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        )}
      </div>
      {children}
      {error && (
        <span id={msgId} className="text-xs font-medium text-accent-red">
          {error}
        </span>
      )}
    </div>
  );
}
