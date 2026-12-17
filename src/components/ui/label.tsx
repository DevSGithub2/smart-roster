// [FRONTEND · shadcn/ui building block (generated)]
// What: The Label (form field label) component, copied in by "npx shadcn add" (CLAUDE.md §4:
//       Tailwind + shadcn/ui).
// Why:  Ready-made, accessible UI pieces so we don't hand-build basics. Not edited by hand;
//       Prettier skips this folder.

"use client"

import * as React from "react"
import { cn } from "cn"
import { Label as LabelPrimitive } from "radix-ui"

function Label({
  className,
  ...props
}: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        "flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

export { Label }
