import { ChevronRight, CircleCheck, UserX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { CandidateView, ConflictView } from "@/server/services/overviewService";
import { COVERAGE_GAP_TYPES, CONFLICT_LABEL } from "./conflictLabels";
import { SeverityBadge } from "./SeverityBadge";

/** Conflicts of the month: errors always visible, warnings (soft rules) folded away (D7, D8). */
export function ConflictPanel({ conflicts }: { conflicts: ConflictView[] }): React.ReactElement {
  const errors = conflicts.filter((c) => c.severity === "error");
  const warnings = conflicts.filter((c) => c.severity === "warning");

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Conflicts and coverage gaps</h2>
        </CardTitle>
        <CardDescription>
          Errors break a hard rule (required coverage, leave, weekly off, capacity) and need
          attention before publishing. Warnings are preferences the roster could not meet.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {errors.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400">
            <CircleCheck className="size-4" aria-hidden />
            No errors: every required day is covered and every hard rule is met.
          </p>
        ) : (
          <ConflictsByDay conflicts={errors} />
        )}

        {warnings.length > 0 && (
          <details className="group rounded-lg border">
            <summary className="hover:bg-muted/50 flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm font-medium">
              <ChevronRight
                className="size-4 transition-transform group-open:rotate-90"
                aria-hidden
              />
              {warnings.length} warning{warnings.length === 1 ? "" : "s"}
              <span className="text-muted-foreground font-normal">
                — preferences overridden to keep clients covered
              </span>
            </summary>
            <div className="border-t px-3 pb-2">
              <ConflictsByDay conflicts={warnings} />
            </div>
          </details>
        )}
      </CardContent>
    </Card>
  );
}

function ConflictsByDay({ conflicts }: { conflicts: ConflictView[] }): React.ReactElement {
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
              <ConflictItem key={c.key} conflict={c} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ConflictItem({ conflict: c }: { conflict: ConflictView }): React.ReactElement {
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
        <span className="text-sm font-medium">{c.brandProcess ?? c.employee}</span>
        <span className="text-muted-foreground text-xs">{CONFLICT_LABEL[c.type]}</span>
      </div>
      <p className="text-sm">{c.message}</p>
      {isGap && c.candidates.length > 0 && <CoverOptions candidates={c.candidates} />}
    </li>
  );
}

/** Every suggested cover person with the reason, best fit first (suggestBackup.ts tiers). */
function CoverOptions({ candidates }: { candidates: CandidateView[] }): React.ReactElement {
  return (
    <details className="group/options text-xs">
      <summary className="text-primary w-fit cursor-pointer list-none hover:underline">
        Why these people? See {candidates.length} cover option{candidates.length === 1 ? "" : "s"}
      </summary>
      <ol className="mt-1.5 flex flex-col gap-1 pl-1">
        {candidates.map((k, i) => (
          <li key={`${k.name}-${i}`}>
            <span className="font-medium">{k.name}</span>
            {/* The reason already mentions a public holiday when covering would mean working one. */}
            <span className="text-muted-foreground">
              {" "}
              — {k.reason}; can take {k.capacityLeft} more
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}
