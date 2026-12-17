// [FRONTEND · server component]
// What: The key to the grid's labels and colours (WORK, WEEKLY_OFF, LEAVE…).
// Why:  Makes the grid readable for anyone new to it. It sits right above the grid, so the key is
//       seen before the colours it explains.

import { STATUS_TEXT } from "@/lib/roster/buildRosterView";
import type { EntryStatus } from "@/lib/scheduler/types";
import { cn } from "@/lib/utils";
import { CELL_CLASS, COVERAGE_STYLE } from "./statusStyles";

// The six statuses, in the order STATUS_TEXT lists them.
const STATUSES = Object.keys(STATUS_TEXT) as EntryStatus[];

/** Key to the grid's labels and colours, shown as a bar right above the grid. */
export function Legend(): React.ReactElement {
  return (
    // Two labelled rows: what a person's cell means, and what a coverage-row symbol means.
    <section
      aria-label="Key to the roster colours"
      className="bg-muted/40 text-muted-foreground flex flex-col gap-2 rounded-lg border px-3 py-2 text-xs"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <span className="text-foreground w-24 shrink-0 font-medium">Cells</span>
        {STATUSES.map((status) => (
          <span key={status} className="flex items-center gap-1.5">
            <span
              className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium", CELL_CLASS[status])}
            >
              {status === "WORK" ? "2" : STATUS_TEXT[status].short}
            </span>
            {status === "WORK"
              ? "Working (number of brand-processes; • = free to cover)"
              : STATUS_TEXT[status].long}
          </span>
        ))}
        {/* The rings drawn around a cell when that person has an error or a note that day. */}
        <span className="flex items-center gap-1.5">
          <span className="bg-background rounded px-2 py-0.5 ring-2 ring-red-500 ring-inset">
            &nbsp;
          </span>
          Has an error
        </span>
        <span className="flex items-center gap-1.5">
          <span className="bg-background rounded px-2 py-0.5 ring-1 ring-slate-400 ring-inset dark:ring-slate-500">
            &nbsp;
          </span>
          Has a note
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <span className="text-foreground w-24 shrink-0 font-medium">Coverage rows</span>
        {(["MET", "SHORT", "UNCOVERED"] as const).map((s) => (
          <span key={s} className="flex items-center gap-1.5">
            <span className={cn("rounded px-1", COVERAGE_STYLE[s].className)}>
              {COVERAGE_STYLE[s].symbol}
            </span>
            {s === "MET" ? "Covered" : s === "SHORT" ? "Short" : "Uncovered"}
          </span>
        ))}
      </div>
    </section>
  );
}
