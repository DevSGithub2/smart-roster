// [FRONTEND · helper]
// What: Short readable names for each conflict type, and which types are coverage gaps someone
//       could fill.
// Why:  One place for the wording, so every screen uses the same names.

import type { ConflictType } from "@/lib/scheduler/types";

/** Short names for conflict types, as the manager sees them. */
export const CONFLICT_LABEL: Record<ConflictType, string> = {
  NO_COVERAGE: "No coverage",
  UNDER_MIN_STAFF: "Understaffed",
  OFF_OR_LEAVE_ON_REQUIRED_DAY: "Absence leaves a gap",
  OVER_CAPACITY: "Over capacity",
  SHIFT_CLASH: "Shift clash",
  MULTI_BRAND_GAP: "Gap across brands",
  WEEKLY_OFF_MISSING: "Weekly off missing",
  TOO_MANY_CONSECUTIVE_DAYS: "Too many days in a row",
  PREFERENCE_VIOLATED: "Preference not met",
};

/** Conflicts about a brand-process day that someone could fill (the rest are about one person). */
export const COVERAGE_GAP_TYPES: ReadonlySet<ConflictType> = new Set([
  "NO_COVERAGE",
  "UNDER_MIN_STAFF",
  "OFF_OR_LEAVE_ON_REQUIRED_DAY",
]);
