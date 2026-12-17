// [ENGINE · pure scheduling logic (no database, no UI)]
// Coverage per brand-process per required day (C3): needed vs actually covered. Computed from the
// roster entries alone, so it also works after a manager edits cells (E7, F3).

import type { CoverageRequirements } from "./calendar";
import type { CoverageCell, ISODate, RosterEntry } from "./types";

export function computeCoverage(
  required: CoverageRequirements,
  entries: RosterEntry[],
): CoverageCell[] {
  // Pass 1: for every WORK entry, record the person under each brand-process they cover that day.
  const coveredBy = new Map<string, string[]>(); // "date|bpId" -> employee ids
  for (const entry of entries) {
    if (entry.status !== "WORK") continue;
    for (const bpId of entry.brandProcessIds) {
      const key = `${entry.date}|${bpId}`;
      coveredBy.set(key, [...(coveredBy.get(key) ?? []), entry.employeeId]);
    }
  }

  // Pass 2: for every required (date, brand-process), compare how many cover it with how many are
  // needed: enough -> MET, none -> UNCOVERED, some -> SHORT.
  const cells: CoverageCell[] = [];
  const dates: ISODate[] = [...required.keys()].sort();
  for (const date of dates) {
    for (const [brandProcessId, needed] of required.get(date)!) {
      const assigned = [...(coveredBy.get(`${date}|${brandProcessId}`) ?? [])].sort();
      const status =
        assigned.length >= needed ? "MET" : assigned.length === 0 ? "UNCOVERED" : "SHORT";
      cells.push({ date, brandProcessId, required: needed, assigned, status });
    }
  }
  return cells;
}
