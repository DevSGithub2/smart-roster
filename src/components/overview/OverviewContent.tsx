// [FRONTEND · server component]
// What: Loads the month's overview from the server (overviewService) and shows the status banner,
//       stat cards, conflict panel and the fair share of work.
// Why:  Keeps data loading out of the page file, and lets it load behind a skeleton.

import { CalendarDays } from "lucide-react";
import { EmptyState } from "@/components/layout/EmptyState";
import { ConflictPanel } from "@/components/roster/ConflictPanel";
import { formatMonth, parseMonth } from "@/lib/month";
import { getMonthOverview } from "@/server/services/overviewService";
import { RosterStatusBanner } from "./RosterStatusBanner";
import { StatCards } from "./StatCards";
import { WorkloadCard } from "./WorkloadCard";

type OverviewContentProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Reads the month from the URL and the roster from the database, so it renders inside Suspense. */
export async function OverviewContent({
  searchParams,
}: OverviewContentProps): Promise<React.ReactElement> {
  // A server component can `await`: read the month from the URL, then load the overview on the
  // server.
  const month = parseMonth((await searchParams).month);
  const overview = await getMonthOverview(month);

  return (
    <>
      {/* The stat cards always show; the status banner, the conflict list and the work spread only
          once a roster exists. */}
      <StatCards {...overview} />
      {overview.roster ? (
        <>
          <RosterStatusBanner roster={overview.roster} errors={overview.summary?.errors ?? 0} />
          <ConflictPanel
            conflicts={overview.conflicts}
            month={month}
            rosterVersion={overview.roster.version}
          />
          {overview.workload && <WorkloadCard workload={overview.workload} month={month} />}
        </>
      ) : (
        <EmptyState
          icon={CalendarDays}
          title={`No roster for ${formatMonth(month)} yet`}
          description="Press Generate in the header to build a draft. The engine plans weekly offs, staffs every brand-process and lists anything that needs your attention."
        />
      )}
    </>
  );
}
