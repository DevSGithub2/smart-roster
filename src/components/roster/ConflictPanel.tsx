// [FRONTEND · server component]
// What: List of conflicts grouped by date: errors always shown, notes (soft warnings) folded away,
//       each with a
//       message and suggested cover people.
// Why:  D1–D8 and C5: explain what needs attention, and separate hard errors from soft warnings
//       (D7).

import { ChevronRight, CircleCheck, UserX } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { MonthKey } from "@/lib/month";
import type { ConflictView } from "@/server/services/overviewService";
import { AssignCoverButton } from "./AssignCoverButton";
import { COVERAGE_GAP_TYPES, CONFLICT_LABEL } from "./conflictLabels";
import { SeverityBadge } from "./SeverityBadge";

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
            client is not covered on a day, or a hard rule (leave, weekly off, daily limit) is
            broken. Fix these before publishing; each one lists who is free to cover.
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
          <ConflictsByDay conflicts={errors} month={month} rosterVersion={rosterVersion} />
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

function ConflictItem({
  conflict: c,
  month,
  rosterVersion,
}: {
  conflict: ConflictView;
  month: MonthKey;
  rosterVersion: number;
}): React.ReactElement {
  // A gap someone could fill shows its cover options; a gap nobody can fill gets the "Needs
  // decision" badge.
  const isGap = COVERAGE_GAP_TYPES.has(c.type) && c.severity === "error";
  // The engine's message already names the top candidates, or says nobody can cover (D8).
  const needsDecision = isGap && c.candidates.length === 0;
  return (
    <li className="flex flex-col gap-1.5 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <SeverityBadge severity={c.severity} />
        {needsDecision && (
          <Badge className="bg-red-600 text-white dark:bg-red-500">
            <UserX aria-hidden />
            Needs decision
          </Badge>
        )}
        {c.brandHref ? (
          <Link href={c.brandHref} className="text-sm font-medium hover:underline">
            {c.brandProcess}
          </Link>
        ) : (
          <span className="text-sm font-medium">{c.brandProcess ?? c.employee}</span>
        )}
        <span className="text-muted-foreground text-xs">{CONFLICT_LABEL[c.type]}</span>
      </div>
      <p className="text-sm">{c.message}</p>
      {isGap && c.candidates.length > 0 && (
        <CoverOptions conflict={c} month={month} rosterVersion={rosterVersion} />
      )}
    </li>
  );
}

/** Suggested cover people, best fit first (suggestBackup.ts tiers), each one click to apply (F1). */
function CoverOptions({
  conflict: c,
  month,
  rosterVersion,
}: {
  conflict: ConflictView;
  month: MonthKey;
  rosterVersion: number;
}): React.ReactElement {
  return (
    <details className="group/options text-xs">
      <summary className="text-primary w-fit cursor-pointer list-none hover:underline">
        Fix it: choose who covers ({c.candidates.length} option
        {c.candidates.length === 1 ? "" : "s"})
      </summary>
      <ol className="mt-2 flex flex-col gap-1.5 pl-1">
        {c.candidates.map((k) => (
          <li key={k.employeeId} className="flex flex-wrap items-center gap-2">
            <AssignCoverButton
              month={month}
              rosterVersion={rosterVersion}
              employeeId={k.employeeId}
              name={k.name}
              date={c.date}
              brandProcessId={c.brandProcessId ?? ""}
              brandProcess={c.brandProcess ?? ""}
            />
            <span className="font-medium">{k.name}</span>
            {/* The reason already mentions a public holiday when covering would mean working one. */}
            <span className="text-muted-foreground">
              — {k.reason}; can take {k.capacityLeft} more
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}
