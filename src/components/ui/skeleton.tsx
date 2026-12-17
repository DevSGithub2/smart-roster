// [FRONTEND · shadcn/ui building block (generated)]
// What: The Skeleton (loading placeholder) component, copied in by "npx shadcn add" (CLAUDE.md §4:
//       Tailwind + shadcn/ui).
// Why:  Ready-made, accessible UI pieces so we don't hand-build basics. Not edited by hand;
//       Prettier skips this folder.

import { cn } from "cn"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-md bg-muted", className)}
      {...props}
    />
  )
}

export { Skeleton }
