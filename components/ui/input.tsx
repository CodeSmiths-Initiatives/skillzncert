import * as React from "react"

import { cn } from "@/lib/utils"

/** Shared field styling (input, select, textarea) from the portal design's .ctl controls. */
export const fieldBase = cn(
  "w-full min-w-0 rounded-xl border-[1.5px] border-line bg-surface px-3.5 text-[15px] text-ink outline-none transition-[color,border-color,box-shadow] md:text-sm max-sm:text-base pointer-coarse:text-base",
  "placeholder:text-ink-3 selection:bg-primary selection:text-primary-foreground",
  "focus-visible:border-brand focus-visible:ring-[3px] focus-visible:ring-brand/15",
  "disabled:cursor-not-allowed disabled:bg-surface-2 disabled:opacity-60",
  "aria-invalid:border-accent-red aria-invalid:ring-accent-red/15",
  // State set by <FormField> (group/field data-state="error" | "success")
  "group-data-[state=error]/field:border-accent-red group-data-[state=success]/field:border-brand"
)

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        fieldBase,
        "h-12 file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-ink",
        className
      )}
      {...props}
    />
  )
}

export { Input }
