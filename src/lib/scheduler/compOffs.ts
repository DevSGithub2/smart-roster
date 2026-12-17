// [ENGINE · pure scheduling logic (no database, no UI)]
// Comp-offs earned by covering a brand-process on a public holiday (ASSUMPTIONS L5, D2).
// Works on any roster entries (generated or edited), so publishing credits what was actually rostered.

import type { EarnedCompOff, Holiday, RosterEntry } from "./types";

export function earnedCompOffs(entries: RosterEntry[], holidays: Holiday[]): EarnedCompOff[] {
  // Every WORK entry that covers at least one brand-process on a public holiday earns one comp-off.
  // Sorted by date, then employee.
  const holidayDates = new Set(holidays.map((h) => h.date));
  return entries
    .filter((e) => e.status === "WORK" && e.brandProcessIds.length > 0 && holidayDates.has(e.date))
    .map((e) => ({ employeeId: e.employeeId, date: e.date }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.employeeId.localeCompare(b.employeeId));
}
