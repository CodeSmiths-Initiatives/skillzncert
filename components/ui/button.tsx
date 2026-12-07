import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-bold transition-all cursor-pointer disabled:pointer-events-none disabled:opacity-55 disabled:shadow-none [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-[17px] shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-ring/30 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_8px_20px_-8px_color-mix(in_srgb,var(--primary)_75%,transparent)] hover:-translate-y-px hover:brightness-90",
        destructive:
          "bg-accent-red text-white shadow-[0_8px_20px_-8px_rgba(200,30,30,.7)] hover:bg-accent-red-dark focus-visible:ring-accent-red/25",
        outline:
          "border border-line bg-surface text-ink-2 hover:border-[#9cc3c6] hover:text-brand-ink",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost:
          "text-ink-2 hover:bg-hover hover:text-ink",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-[46px] px-[22px] has-[>svg]:px-5",
        sm: "h-9 pointer-coarse:h-11 rounded-[10px] gap-1.5 px-3.5 text-[13px] has-[>svg]:px-3",
        lg: "h-[52px] px-7 text-[15px] has-[>svg]:px-6",
        icon: "size-10 pointer-coarse:size-11 rounded-[11px]",
        "icon-sm": "size-8 pointer-coarse:size-11 rounded-lg",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Spinner() {
  return (
    <span
      aria-hidden
      className="size-[18px] animate-spin rounded-full border-[2.5px] border-current/40 border-t-current"
    />
  )
}

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    /** Shows a spinner and disables the button. Ignored with asChild. */
    loading?: boolean
  }) {
  const Comp = asChild ? Slot : "button"
  const showSpinner = loading && !asChild

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={disabled || showSpinner}
      aria-busy={showSpinner || undefined}
      {...props}
    >
      {showSpinner ? (
        <>
          <Spinner />
          {children}
        </>
      ) : (
        children
      )}
    </Comp>
  )
}

export { Button, buttonVariants }
