import * as React from "react"

import { cn } from "@/lib/utils"
import { fieldBase } from "./input"

/** Native <select> styled like the design's form controls. */
function Select({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      data-slot="select"
      className={cn(fieldBase, "select-chevron h-12 cursor-pointer appearance-none pr-10", className)}
      {...props}
    />
  )
}

export { Select }
