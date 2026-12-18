// [FRONTEND · server component]
// What: List of conflicts grouped by date: errors always shown, notes (soft warnings) folded away.
//       Each conflict (ConflictItem.tsx) says what is wrong and how to fix it.
// Why:  D1–D8 and C5: explain what needs attention, and separate hard errors from soft warnings
//       (D7).

import { ChevronRight, CircleCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { MonthKey } from "@/lib/month";
import type { ConflictView } from "@/server/services/overviewService";
import { ConflictItem } from "./ConflictItem";
import { FixAllButton } from "./FixAllButton";
import { CONFLICT_LABEL } from "./conflictLabels";

/** Conflicts of the month: errors always visible, warnings (soft rules) folded away (D7, D8). */
export function ConflictPanel({
  conflicts,
  month,
  rosterVersion,
}: {
  conflicts: ConflictView[];
  month: MonthKey;
  /** The roster version this page was drawn from; "Assign" sends it back (stale-page check). */
  rosterVersion: number;
}): React.ReactElement {
  // Split the list: errors are always shown, warnings are folded inside a <details> element.
  const errors = conflicts.filter((c) => c.severity === "error");
  const warnings = conflicts.filter((c) => c.severity === "warning");

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Conflicts and coverage gaps</h2>
        </CardTitle>
        {/* Red errors vs grey notes in plain words, coloured like the badges in the list below. */}
        <CardDescription className="flex flex-col gap-1">
          <span>
            <strong className="font-medium text-red-700 dark:text-red-400">Red errors</strong>: a
            client is not covered on a day, or a hard rule (leave, weekly off, days in a row, daily
            limit) is broken. Fix these before publishing: each one says how, with one-click fixes
            and links to the page where it is done.
          </span>
          <span>
            <strong className="text-foreground font-medium">Notes</strong>: for information only.
            Mostly an employee&apos;s wish, such as a preferred day off, that could not be met
            because a client needed them. The roster is still valid; no action needed.
          </span>
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {errors.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400">
            <CircleCheck className="size-4" aria-hidden />
            No errors: every required day is covered and every hard rule is met.
          </p>
        ) : (
          <>
            <ErrorSummary errors={errors} month={month} />
            <ConflictsByDay conflicts={errors} month={month} rosterVersion={rosterVersion} />
          </>
        )}

        {warnings.length > 0 && (
          <details className="group rounded-lg border">
            <summary className="hover:bg-muted/50 flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm font-medium">
              <ChevronRight
                className="size-4 transition-transform group-open:rotate-90"
                aria-hidden
              />
              {warnings.length} note{warnings.length === 1 ? "" : "s"}
              <span className="text-muted-foreground font-normal">
                — for information; the roster is still valid
              </span>
            </summary>
            <div className="border-t px-3 pb-2">
              <ConflictsByDay conflicts={warnings} month={month} rosterVersion={rosterVersion} />
            </div>
          </details>
        )}
      </CardContent>
    </Card>
  );
}

function ConflictsByDay({
  conflicts,
  month,
  rosterVersion,
}: {
  conflicts: ConflictView[];
  month: MonthKey;
  rosterVersion: number;
}): React.ReactElement {
  // Conflicts arrive sorted by date, so consecutive grouping keeps the days in order.
  const days = new Map<string, ConflictView[]>();
  for (const c of conflicts) days.set(c.dayLabel, [...(days.get(c.dayLabel) ?? []), c]);

  return (
    <div className="flex flex-col gap-4">
      {[...days].map(([dayLabel, dayConflicts]) => (
        <section key={dayLabel} aria-label={dayLabel}>
          <h3 className="text-muted-foreground pt-2 text-xs font-semibold tracking-wide uppercase">
            {dayLabel}
          </h3>
          <ul className="divide-y">
            {dayConflicts.map((c) => (
              <ConflictItem key={c.key} conflict={c} month={month} rosterVersion={rosterVersion} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** One line before the list: how many errors of each kind, e.g. "6 to fix: 5 × Absence leaves a
 *  gap · 1 × Too many days in a row", so the manager sees the shape of the work at a glance, and
 *  "Fix all" to clear every one the engine can, after showing the plan. */
function ErrorSummary({
  errors,
  month,
}: {
  errors: ConflictView[];
  month: MonthKey;
}): React.ReactElement {
  const counts = new Map<string, number>();
  for (const c of errors) {
    const label = CONFLICT_LABEL[c.type];
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="font-medium text-red-700 dark:text-red-400">{errors.length} to fix:</span>
      {[...counts].map(([label, n]) => (
        <span
          key={label}
          className="rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          {n} × {label}
        </span>
      ))}
      <span className="ml-auto">
        <FixAllButton month={month} />
      </span>
    </div>
  );
}
