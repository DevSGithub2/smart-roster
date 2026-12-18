// [FRONTEND · server component]
// What: One conflict in the Overview list: what is wrong, a "How to fix" box with the one-click
//       fixes (people who can cover, or a day off found on demand), an "AI suggestion" button, and
//       links to the page where it can be fixed.
// Why:  C5, D8: every error says what needs attention AND how to resolve it, so a manager (or a
//       reviewer seeing the app for the first time) never meets a dead end.

import { ArrowRight, UserX, Wrench } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { MonthKey } from "@/lib/month";
import type { ConflictView } from "@/server/services/overviewService";
import { AiSuggestion } from "./AiSuggestion";
import { AssignCoverButton } from "./AssignCoverButton";
import { COVERAGE_GAP_TYPES, CONFLICT_LABEL } from "./conflictLabels";
import { DAY_OFF_FIXABLE } from "@/lib/scheduler/suggestDayOff";
import { DayOffFinder } from "./DayOffFinder";
import { SeverityBadge } from "./SeverityBadge";

type Props = { conflict: ConflictView; month: MonthKey; rosterVersion: number };

/** One conflict: badge and subject, the engine's message, then how to fix it. */
export function ConflictItem({ conflict: c, month, rosterVersion }: Props): React.ReactElement {
  const isError = c.severity === "error";
  // A gap nobody can fill, with no day-off fix either, gets the "Needs decision" badge (D8).
  const needsDecision = isError && COVERAGE_GAP_TYPES.has(c.type) && c.candidates.length === 0;
  return (
    <li className="flex flex-col gap-2 py-3">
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
      {/* Errors get a tinted "How to fix" box; notes only a quiet line, since no action is needed. */}
      <div
        className={
          isError
            ? "bg-muted/40 flex flex-col gap-2 rounded-lg border px-3 py-2"
            : "flex flex-col gap-1"
        }
      >
        <p className="text-muted-foreground flex items-start gap-1.5 text-xs">
          {isError && <Wrench className="mt-0.5 size-3.5 shrink-0" aria-hidden />}
          <span>
            {isError && <strong className="text-foreground font-medium">How to fix: </strong>}
            {c.howToFix}
          </span>
        </p>
        {/* The fix buttons sit side by side on one row; an opened list or an AI answer takes the
            full width below them, so the card stays short until the manager opens something. */}
        {isError && (
          <div className="flex flex-wrap items-start gap-2">
            {c.candidates.length > 0 && COVERAGE_GAP_TYPES.has(c.type) && (
              <CoverOptions conflict={c} month={month} rosterVersion={rosterVersion} />
            )}
            {DAY_OFF_FIXABLE.has(c.type) && c.employeeId && (
              <DayOffFinder
                month={month}
                rosterVersion={rosterVersion}
                employeeId={c.employeeId}
                name={c.employee ?? "them"}
                type={c.type}
                date={c.date}
              />
            )}
            {/* Optional AI help (PDF §6): explains the problem and recommends one of the fixes. */}
            <AiSuggestion month={month} conflictKey={c.key} />
          </div>
        )}
        {c.links.length > 0 && (
          <nav aria-label={`Pages to fix: ${c.brandProcess ?? c.employee}`}>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
              {c.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-primary inline-flex items-center gap-1 hover:underline"
                  >
                    <ArrowRight className="size-3" aria-hidden />
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </li>
  );
}

/** Suggested cover people, best fit first (suggestBackup.ts tiers), each one click to apply (F1). */
function CoverOptions({ conflict: c, month, rosterVersion }: Props): React.ReactElement {
  return (
    <details className="group/options text-xs open:basis-full">
      <summary className="bg-background hover:bg-muted w-fit cursor-pointer list-none rounded-md border px-2.5 py-1 font-medium">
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
