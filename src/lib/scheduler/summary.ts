// [ENGINE · pure scheduling logic (no database, no UI)]
// Headline numbers of a roster check, shared by the header toasts and the Overview stat cards.

import type { Conflict, CoverageCell } from "./types";

export type RunSummary = {
  errors: number;
  warnings: number;
  /** Required brand-process-days that are fully staffed. */
  coveredDays: number;
  requiredDays: number;
  /** coveredDays / requiredDays as 0–100, rounded DOWN so a month with gaps never shows 100%. */
  coveragePct: number;
};

export function summarize(coverage: CoverageCell[], conflicts: Conflict[]): RunSummary {
  // Count the fully staffed required days, and the errors and warnings. Coverage % keeps one
  // decimal and is rounded DOWN.
  const coveredDays = coverage.filter((c) => c.status === "MET").length;
  const requiredDays = coverage.length;
  return {
    errors: conflicts.filter((c) => c.severity === "error").length,
    warnings: conflicts.filter((c) => c.severity === "warning").length,
    coveredDays,
    requiredDays,
    coveragePct: requiredDays === 0 ? 100 : Math.floor((coveredDays / requiredDays) * 1000) / 10,
  };
}

/** Identity of a conflict across checks: same type, day and subject = the same conflict. */
export type ConflictIdentity = Pick<Conflict, "type" | "date" | "brandProcessId" | "employeeId">;

export const conflictKey = (c: ConflictIdentity): string =>
  `${c.type}|${c.date}|${c.brandProcessId ?? ""}|${c.employeeId ?? ""}`;

/** How many conflicts appeared and disappeared between two checks of the same roster (R7). */
export function diffConflicts(
  before: ConflictIdentity[],
  after: ConflictIdentity[],
): { newConflicts: number; resolvedConflicts: number } {
  // Compare the two sets of keys: in "after" but not "before" = new; in "before" but not "after" =
  // resolved.
  const beforeKeys = new Set(before.map(conflictKey));
  const afterKeys = new Set(after.map(conflictKey));
  return {
    newConflicts: [...afterKeys].filter((k) => !beforeKeys.has(k)).length,
    resolvedConflicts: [...beforeKeys].filter((k) => !afterKeys.has(k)).length,
  };
}
