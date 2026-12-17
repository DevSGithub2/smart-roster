import { Suspense } from "react";
import { ResetDemoButton } from "@/components/admin/ResetDemoButton";
import { PageShell } from "@/components/layout/PageShell";
import { OverviewContent } from "@/components/overview/OverviewContent";
import { OverviewSkeleton } from "@/components/overview/OverviewSkeleton";

export default function OverviewPage({ searchParams }: PageProps<"/">): React.ReactElement {
  return (
    <PageShell
      title="Overview"
      description="Generate the month's roster, review coverage gaps and conflicts, then publish."
      actions={<ResetDemoButton />}
    >
      <Suspense fallback={<OverviewSkeleton />}>
        <OverviewContent searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
