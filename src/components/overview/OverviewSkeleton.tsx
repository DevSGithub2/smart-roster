// [FRONTEND · server component]
// What: Grey placeholder boxes in the Overview's shape while data loads.
// Why:  Loading states everywhere (CLAUDE.md §12): the page never looks broken while it waits.

import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder with the Overview's shape while the roster is loaded and checked. */
export function OverviewSkeleton(): React.ReactElement {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading overview">
      {/* Four boxes where the stat cards will be, then the status banner and the conflict panel. */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-30 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-20 rounded-xl" />
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}
