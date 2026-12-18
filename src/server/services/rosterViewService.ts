// [BACKEND · service]
// What: Loads one month's roster and data for the five roster views.
// Why:  Read once from the database, then shape the data in pure functions (lib/roster).

import "server-only";
import { APP_TIME_ZONE } from "@/lib/config";
import type { MonthKey } from "@/lib/month";
import type { RosterMonthData } from "@/lib/roster/types";
import { isInMonth } from "@/lib/scheduler/dates";
import { reconcileRoster, validateRoster } from "@/lib/scheduler/validate";
import { getPods, getProcesses } from "@/server/db/directory";
import { loadSchedulerInput } from "@/server/db/monthData";
import { getRoster, getRosterEntries } from "@/server/db/rosters";

/** Today in the operations team's time zone, "YYYY-MM-DD". */
function todayIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIME_ZONE }).format(new Date());
}

export type RosterMonth =
  | { exists: true; data: RosterMonthData }
  | { exists: false; data: Pick<RosterMonthData, "month" | "input" | "pods" | "processes"> };

/**
 * One batched load for every roster view (CLAUDE.md §11). Like the Overview, coverage and conflicts
 * are re-checked live, so the grid always reflects today's leaves and rules (W6).
 */
export async function loadRosterMonth(month: MonthKey): Promise<RosterMonth> {
  // Load everything at once: engine input, pod and process names, and the roster row.
  const [input, pods, processes, roster] = await Promise.all([
    loadSchedulerInput(month),
    getPods(),
    getProcesses(),
    getRoster(month),
  ]);
  if (!roster) return { exists: false, data: { month, input, pods, processes } };

  // Then the cells, re-checked live, plus today's date if it falls in this month (to highlight its
  // column).
  const saved = await getRosterEntries(roster.id);
  const { coverage, conflicts } = validateRoster(input, saved);
  // Show the roster the checker judged, not the raw saved cells: a leave approved after the roster
  // was made shows as Leave at once (instead of "working" with a red ring), and paused
  // brand-processes and inactive people drop out. The saved cells are not changed.
  const entries = reconcileRoster(input, saved);
  const today = todayIso();
  return {
    exists: true,
    data: {
      month,
      rosterVersion: roster.version,
      input,
      pods,
      processes,
      entries,
      coverage,
      conflicts,
      today: isInMonth(today, month) ? today : null,
    },
  };
}
