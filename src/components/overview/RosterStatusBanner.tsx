// [FRONTEND · server component]
// What: Shows where the roster is: not generated, draft, or published, and what changed since the
//       last check.
// Why:  Human in control: the manager always knows whether the roster is final (CLAUDE.md §5 point
//       4).

import { CircleCheck, FileClock, Info, AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { APP_TIME_ZONE } from "@/lib/config";
import type { RosterStatusView } from "@/server/services/overviewService";

// Formats a timestamp like "17 Dec 2026, 3:45 pm" in India time.
const timestamp = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: APP_TIME_ZONE,
});

/** Where the month's roster is in its life: draft -> reviewed -> published (CLAUDE.md §8 step 7). */
export function RosterStatusBanner({
  roster,
  errors,
}: {
  roster: RosterStatusView;
  /** Open errors in today's check: the next step differs when there are none. */
  errors: number;
}): React.ReactElement {
  // Has the data changed since the last saved check (for example, a leave was added)? If so, show a
  // blue note.
  const { newConflicts, resolvedConflicts } = roster.sinceLastCheck;
  const changed = newConflicts + resolvedConflicts > 0;

  return (
    // Tinted by state, matching the badge: amber while red errors remain, green when it is ready
    // to publish or published cleanly.
    <div
      className={`flex flex-col gap-2 rounded-xl border px-4 py-3 text-sm ${
        errors > 0
          ? "border-amber-300 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/20"
          : "border-green-300 bg-green-50/60 dark:border-green-900 dark:bg-green-950/20"
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <StatusBadge roster={roster} />
        <span className="text-muted-foreground">
          Generated {timestamp.format(new Date(roster.generatedAt))}
          {roster.publishedAt &&
            ` · last published ${timestamp.format(new Date(roster.publishedAt))}`}
        </span>
      </div>
      {/* What this status means and what to do next, in plain words. A draft with no errors is
          ready to publish, so it says that instead of asking to fix errors that aren't there. */}
      <p className="text-muted-foreground">
        {roster.status === "published"
          ? "Published: this is the official roster. Nothing is emailed; share it from the Roster page with Export CSV. Any later edit turns it back into a draft until you publish again. Leaves and rule changes are still re-checked live below."
          : errors > 0
            ? `Draft: not final yet. Fix the ${errors === 1 ? "red error" : `${errors} red errors`} below, then press Publish to make it the official roster. You can Generate again any time; cells you edited by hand are kept.`
            : "Draft: not final yet, but there are no errors. Press Publish to make it the official roster. You can Generate again any time; cells you edited by hand are kept."}
      </p>
      {changed && (
        <p className="flex items-start gap-2 text-blue-700 dark:text-blue-300">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          Data changed since the last saved check: {newConflicts} new, {resolvedConflicts} resolved.
          Press Validate to save this check.
        </p>
      )}
    </div>
  );
}

// Draft (grey), Published with errors (orange) or Published (green), each with an icon and a word.
function StatusBadge({ roster }: { roster: RosterStatusView }): React.ReactElement {
  if (roster.status === "draft") {
    return (
      <Badge variant="secondary">
        <FileClock aria-hidden />
        Draft
      </Badge>
    );
  }
  if (roster.publishedWithErrors) {
    return (
      <Badge className="bg-orange-500/10 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300">
        <AlertTriangle aria-hidden />
        Published with errors
      </Badge>
    );
  }
  return (
    <Badge className="bg-green-500/10 text-green-700 dark:bg-green-500/20 dark:text-green-300">
      <CircleCheck aria-hidden />
      Published
    </Badge>
  );
}
