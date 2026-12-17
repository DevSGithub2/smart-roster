// [FRONTEND · page]
// What: URL / — the Overview: stat cards, roster status, and the conflict list for the selected
//       month, plus the Reset demo data button.
// Why:  The manager's home screen: see at a glance whether the month is covered and what needs
//       attention BEFORE publishing (R6, C5, D8).

import { Suspense } from "react";
import { ResetDemoButton } from "@/components/admin/ResetDemoButton";
import { PageShell } from "@/components/layout/PageShell";
import { OverviewContent } from "@/components/overview/OverviewContent";
import { OverviewSkeleton } from "@/components/overview/OverviewSkeleton";

// searchParams (the ?month= in the URL) is passed to OverviewContent, which reads it inside
// Suspense.
export default function OverviewPage({ searchParams }: PageProps<"/">): React.ReactElement {
  return (
    <PageShell
      title="Overview"
      description="Generate the month's roster, review coverage gaps and conflicts, then publish."
      actions={<ResetDemoButton />}
    >
      {/* While OverviewContent loads and checks the roster, show a skeleton in the same shape. */}
      <Suspense fallback={<OverviewSkeleton />}>
        <OverviewContent searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
