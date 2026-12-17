// [FRONTEND · helper]
// What: Turns a roster check's numbers into short text, e.g. '99.4% covered · 5 errors · 20
//       notes' (notes = soft warnings: the roster is still valid).
// Why:  The same wording in every toast after Generate, Validate or an edit.

import type { RunSummary } from "@/lib/scheduler/summary";

/** "1 open error", "5 open errors" */
export const issues = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? "" : "s"}`;

/** "99.4% of required days covered · 5 errors · 20 notes" */
export function describeRun({ coveragePct, errors, warnings }: RunSummary): string {
  return `${coveragePct}% of required days covered · ${issues(errors, "error")} · ${issues(warnings, "note")}`;
}
