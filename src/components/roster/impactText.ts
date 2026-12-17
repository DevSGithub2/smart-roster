// [FRONTEND · helper]
// What: Shows the toast after an edit: 'Fixed 2, new 1: …'.
// Why:  R7: the manager must see the impact of every manual change.

import { toast } from "sonner";
import type { ActionResult } from "@/features/roster/actions";
import type { EditImpact } from "@/server/services/editService";

/** Toast that tells the manager what an edit fixed and what it broke (R7). */
export function showImpact(result: ActionResult<EditImpact>, done: string): boolean {
  if (!result.ok) {
    toast.error(result.error);
    return false;
  }
  // Build the summary line. If the edit created new problems, show an orange warning that stays 12
  // seconds with their wording; otherwise a green success toast. Returns true so the caller can
  // close its panel.
  const { newConflicts, resolvedConflicts, newMessages, errors, warnings } = result.data;
  const summary = `${resolvedConflicts} conflict${resolvedConflicts === 1 ? "" : "s"} resolved, ${newConflicts} new · now ${errors} errors, ${warnings} warnings`;
  const description =
    newMessages.length > 0 ? `${summary}. New: ${newMessages.join(" ")}` : summary;
  if (newConflicts > 0)
    toast.warning(`${done}, but it caused new conflicts`, { description, duration: 12000 });
  else toast.success(done, { description });
  return true;
}
