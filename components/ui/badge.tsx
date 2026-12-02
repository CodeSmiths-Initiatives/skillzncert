import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring/30",
  {
    variants: {
      variant: {
        default: "border-transparent bg-brand-soft text-brand-ink",
        secondary: "border-transparent bg-line-2 text-ink-2",
        destructive: "border-transparent bg-accent-red-soft text-accent-red",
        outline: "border-line text-ink-2",
        success: "border-transparent bg-brand-soft text-brand-ink",
        warning: "border-transparent bg-warn-soft text-warn",
        danger: "border-transparent bg-accent-red-soft text-accent-red",
        info: "border-transparent bg-violet-soft text-violet",
        neutral: "border-transparent bg-line-2 text-ink-2",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }