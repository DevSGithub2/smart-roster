// [FRONTEND · client component (runs in the browser)]
// What: "Fix it: choose a day off" under a too-many-days-in-a-row (or missing weekly off) error.
//       Opening it asks the server which days off would fix the error, each with who covers the
//       person's work that day, and shows a "Give day off" button for each.
// Why:  The fix is worked out only when the manager asks: each option re-runs the full checker, so
//       working out every error's options on every page load would make the Overview slow when
//       there are many such errors (e.g. after lowering the limit). It is also always up to date.

"use client";

import { useState, useTransition } from "react";
import { findDaysOffAction } from "@/features/roster/actions";
import type { MonthKey } from "@/lib/month";
import type { ConflictType, ISODate } from "@/lib/scheduler/types";
import type { DayOffView } from "@/server/services/overviewService";
import { GiveDayOffButton } from "./GiveDayOffButton";

type Props = {
  month: MonthKey;
  /** The roster version the page was drawn from, passed on to "Give day off" (stale-page check). */
  rosterVersion: number;
  employeeId: string;
  name: string;
  type: ConflictType;
  date: ISODate;
};

// What the panel shows: nothing asked yet, the options, or why there are none.
type Found = { options: DayOffView[] } | { error: string } | null;

/** A fold-out list of days off that fix the error, loaded from the server the first time it opens. */
export function DayOffFinder({ month, rosterVersion, employeeId, name, type, date }: Props) {
  const [found, setFound] = useState<Found>(null);
  const [pending, start] = useTransition();

  // Ask once, the first time the panel is opened; closing and reopening keeps the answer.
  const load = (open: boolean): void => {
    if (!open || found || pending) return;
    start(async () => {
      const result = await findDaysOffAction({ month, employeeId, type, date });
      setFound(result.ok ? { options: result.data } : { error: result.error });
    });
  };

  return (
    <details
      className="group/options text-xs open:basis-full"
      onToggle={(event) => load(event.currentTarget.open)}
    >
      <summary className="bg-background hover:bg-muted w-fit cursor-pointer list-none rounded-md border px-2.5 py-1 font-medium">
        Fix it: choose a day off for {name}
      </summary>
      <div className="mt-2 pl-1" aria-live="polite">
        {pending && <p className="text-muted-foreground">Finding days that work…</p>}
        {found && "error" in found && (
          <p className="text-red-700 dark:text-red-400">{found.error}</p>
        )}
        {found && "options" in found && found.options.length === 0 && (
          <p className="text-muted-foreground">
            No single day off fixes this without leaving a client uncovered. Open the roster and
            change the days by hand, or change the days-in-a-row limit.
          </p>
        )}
        {found && "options" in found && found.options.length > 0 && (
          <ol className="flex flex-col gap-1.5" aria-label={`Days off for ${name}`}>
            {found.options.map((option) => (
              <li key={option.date} className="flex flex-wrap items-center gap-2">
                <GiveDayOffButton
                  month={month}
                  rosterVersion={rosterVersion}
                  employeeId={employeeId}
                  name={name}
                  date={option.date}
                  dayLabel={option.dayLabel}
                />
                <span className="font-medium">{option.dayLabel} off</span>
                <span className="text-muted-foreground">
                  —{" "}
                  {option.covers.length === 0
                    ? "nobody else is needed that day"
                    : option.covers.join("; ")}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </details>
  );
}
