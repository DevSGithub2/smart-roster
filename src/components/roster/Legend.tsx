// [FRONTEND · server component]
// What: The key to the grid's labels and colours (WORK, WEEKLY_OFF, LEAVE…).
// Why:  Makes the grid readable for anyone new to it.

import { STATUS_TEXT } from "@/lib/roster/buildRosterView";
import type { EntryStatus } from "@/lib/scheduler/types";
import { cn } from "@/lib/utils";
import { CELL_CLASS, COVERAGE_STYLE } from "./statusStyles";

// The six statuses, in the order STATUS_TEXT lists them.
const STATUSES = Object.keys(STATUS_TEXT) as EntryStatus[];

/** Key to the grid's labels and colours. */
export function Legend(): React.ReactElement {
  return (
    <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
      {STATUSES.map((status) => (
        <span key={status} className="flex items-center gap-1.5">
          <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium", CELL_CLASS[status])}>
            {status === "WORK" ? "2" : STATUS_TEXT[status].short}
          </span>
          {status === "WORK"
            ? "Working (number of brand-processes; • = free to cover)"
            : STATUS_TEXT[status].long}
        </span>
      ))}
      <span className="flex items-center gap-1.5">
        <span className="rounded px-1.5 py-0.5 ring-2 ring-red-500 ring-inset">&nbsp;</span>
        Has an error
      </span>
      <span className="flex items-center gap-1.5">
        <span className="rounded px-1.5 py-0.5 ring-1 ring-slate-400 ring-inset dark:ring-slate-500">
          &nbsp;
        </span>
        Has a note
      </span>
      <span className="flex items-center gap-1.5">
        {(["MET", "SHORT", "UNCOVERED"] as const).map((s) => (
          <span key={s} className={cn("rounded px-1", COVERAGE_STYLE[s].className)}>
            {COVERAGE_STYLE[s].symbol}
          </span>
        ))}
        Covered · short · uncovered
      </span>
    </div>
  );
}
