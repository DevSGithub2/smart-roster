// [FRONTEND · server component]
// What: "Fair share of work" on the Overview: the spread of work days and backup call-ins in one line,
//       and a folded table with each person's days worked, weekly offs, days away, holidays, backup
//       days and longest run of working days.
// Why:  PDF §6 asks for a fair spread of weekly offs and work. The engine spreads them; this card lets
//       the manager check it, and see at a glance who is carrying more than the rest.

import { ChevronRight, Scale } from "lucide-react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { MonthKey } from "@/lib/month";
import { rosterHref } from "@/lib/roster/links";
import type { WorkloadRow, WorkloadSummary } from "@/lib/scheduler/workload";
import { cn } from "@/lib/utils";

type WorkloadCardProps = { workload: WorkloadSummary; month: MonthKey };

// Plain words for the role column.
const ROLE = { agent: "Agent", floater: "Floater", pod_lead: "Pod lead" } as const;

// The table's columns: header text, a short explanation for screen readers and the tooltip, and the
// row field it shows.
const COLUMNS = [
  { label: "Worked", title: "Days with status Work", key: "workDays" },
  { label: "Weekly offs", title: "Weekly offs given", key: "weeklyOffs" },
  { label: "Away", title: "Leave, comp-off or unavailable", key: "daysAway" },
  { label: "Holidays off", title: "Public holidays taken off", key: "holidaysOff" },
  {
    label: "Holidays worked",
    title: "Public holidays worked (each earns a comp-off)",
    key: "holidaysWorked",
  },
  {
    label: "Backup days",
    title: "Days called in to cover someone else's brand",
    key: "backupDays",
  },
  {
    label: "Longest run",
    title: "Most working days in a row (counting days carried in from last month)",
    key: "longestRun",
  },
] as const;

/** The month's work spread, with every person's counts one click away. */
export function WorkloadCard({ workload, month }: WorkloadCardProps): React.ReactElement {
  const { rows, workDaysRange, averageWorkDays, backupSpread, holidaysWorked, runLimit } = workload;
  // The busiest person (most work days) is highlighted, so an uneven month stands out.
  const busiest = Math.max(0, ...rows.map((r) => r.workDays));
  // A run of working days over the company limit is shown in red: it matches a red error above.
  const overLimit = (r: WorkloadRow, key: (typeof COLUMNS)[number]["key"]): boolean =>
    key === "longestRun" && r.longestRun > runLimit;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Fair share of work</CardTitle>
        <Scale className="text-muted-foreground size-4" aria-hidden />
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {/* The headline: three facts a manager can read in one go. */}
        <ul className="text-muted-foreground grid gap-1 sm:grid-cols-3">
          <li>
            <span className="text-foreground font-medium">
              {workDaysRange ? `${workDaysRange.min}–${workDaysRange.max}` : "—"}
            </span>{" "}
            work days each for people with no leave (average {averageWorkDays} for everyone)
          </li>
          <li>
            <span className="text-foreground font-medium">
              {backupSpread ? `${backupSpread.people} people` : "Nobody"}
            </span>{" "}
            {backupSpread
              ? `share the backup call-ins (${backupSpread.min}–${backupSpread.max} days each)`
              : "had to be called in as a backup"}
          </li>
          <li>
            <span className="text-foreground font-medium">{holidaysWorked}</span> public holiday
            {holidaysWorked === 1 ? "" : "s"} worked in total, each earning a comp-off
          </li>
        </ul>
        <p className="text-muted-foreground text-xs">
          Bold = the most work days; red = more days in a row than the limit ({runLimit}). How it is
          kept fair: weekly offs go to the day that costs coverage least, and co-workers on one
          brand are spread across different days; a gap goes to the backup called in the fewest days
          so far. Differences left are from leave, holidays and each brand&apos;s calendar.
        </p>

        {/* Every person's counts, folded so the Overview stays short. */}
        <details className="group rounded-lg border">
          <summary className="hover:bg-muted/50 flex cursor-pointer list-none items-center gap-2 px-3 py-2 font-medium">
            <ChevronRight
              className="size-4 transition-transform group-open:rotate-90"
              aria-hidden
            />
            Each person&apos;s days ({rows.length})
          </summary>
          <div className="overflow-x-auto border-t">
            <table className="w-full text-xs">
              <caption className="sr-only">Work days, offs and call-ins per person</caption>
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2 text-left font-medium">
                    Employee
                  </th>
                  {COLUMNS.map((c) => (
                    <th
                      key={c.key}
                      scope="col"
                      title={c.title}
                      className="px-2 py-2 text-right font-medium"
                    >
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.employeeId} className="border-t">
                    <th scope="row" className="px-3 py-1.5 text-left font-normal">
                      <Link
                        href={rosterHref({ kind: "employee", id: r.employeeId }, month)}
                        className="hover:underline"
                      >
                        {r.name}
                      </Link>
                      <span className="text-muted-foreground"> · {ROLE[r.role]}</span>
                    </th>
                    {COLUMNS.map((c) => (
                      <td
                        key={c.key}
                        className={cn(
                          "px-2 py-1.5 text-right tabular-nums",
                          c.key === "workDays" && r.workDays === busiest && "font-semibold",
                          overLimit(r, c.key) && "font-semibold text-red-700 dark:text-red-300",
                        )}
                      >
                        {r[c.key]}
                        {/* Not colour alone: a run over the limit also says so in words. */}
                        {overLimit(r, c.key) && <span className="sr-only"> (over the limit)</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </CardContent>
    </Card>
  );
}
