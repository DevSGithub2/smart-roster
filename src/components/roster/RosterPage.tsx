// [FRONTEND · server component]
// What: Frame shared by all five roster views: title, view picker, and the grid loading behind a
//       skeleton.
// Why:  E1–E5 are one component with different scopes, so they never drift apart.

import { Suspense } from "react";
import { PageShell } from "@/components/layout/PageShell";
import { Skeleton } from "@/components/ui/skeleton";
import type { RosterScope } from "@/lib/roster/types";
import { RosterViewContent } from "./RosterViewContent";

type Props = {
  scope: Promise<RosterScope>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Page frame for every roster view: the data loads inside Suspense behind a skeleton. */
export function RosterPage(props: Props): React.ReactElement {
  return (
    <PageShell
      title="Roster"
      description="Who works on each day, who is off, and whether every brand-process is covered."
    >
      <Suspense fallback={<RosterSkeleton />}>
        <RosterViewContent {...props} />
      </Suspense>
    </PageShell>
  );
}

// Placeholder in the grid's shape while the data loads.
function RosterSkeleton(): React.ReactElement {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading roster">
      <Skeleton className="h-10 w-80 rounded-lg" />
      <Skeleton className="h-[60vh] rounded-xl" />
    </div>
  );
}
