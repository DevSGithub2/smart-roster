// [ENGINE · pure scheduling logic (no database, no UI)]
// OPERATING CALENDAR: when does each brand-process need cover, and by how many people?
// This side knows nothing about employees (B7): employee availability lives in availability.ts.

import { monthDays, weekdayOf } from "./dates";
import type { BrandProcess, CoverageOverride, ISODate, SchedulerInput } from "./types";

/** Does the brand-process's calendar rule say it runs on this date? (B1–B3, CUSTOM) */
export function isOperatingDay(
  bp: BrandProcess,
  date: ISODate,
  holidays: ReadonlySet<ISODate>,
): boolean {
  // Work out the two facts every rule needs: is this date a public holiday, and which weekday is
  // it?
  const isHoliday = holidays.has(date);
  const weekday = weekdayOf(date);
  switch (bp.calendarRule) {
    case "ALL_DAYS":
      return true; // B1: 365-day, Sundays and public holidays included
    case "HOLIDAYS_OFF":
      return !isHoliday; // B2: every day except public holidays
    case "SUNDAYS_AND_HOLIDAYS_OFF":
      return !isHoliday && weekday !== "SUN"; // B3
    // CUSTOM: open only on the chosen weekdays, and closed on public holidays if the rule says so.
    case "CUSTOM":
      return bp.customDays.includes(weekday) && !(bp.customHolidaysOff && isHoliday);
  }
}

/**
 * How many people the brand-process needs on this date (0 = no cover needed).
 * Priority (ASSUMPTIONS C4): date override > closed by calendar > weekday rule > default.
 * A date override wins even on a normally-closed day, e.g. "open on this holiday for a sale".
 */
export function requiredStaff(
  bp: BrandProcess,
  date: ISODate,
  holidays: ReadonlySet<ISODate>,
  override: CoverageOverride | undefined,
): number {
  // Each line below is one rule, checked in priority order; the first one that applies decides the
  // answer.
  if (!bp.active) return 0;
  if (override) return override.minStaff;
  if (!isOperatingDay(bp, date, holidays)) return 0;
  return bp.dayRules[weekdayOf(date)] ?? bp.minStaff;
}

/** date -> (brandProcessId -> people needed). Only days/processes that need someone are kept. */
export type CoverageRequirements = Map<ISODate, Map<string, number>>;

/**
 * Coverage needed for every day of the month. Iterates dates in order and brand-processes sorted
 * by id, so the result (and everything built on it) is deterministic (CLAUDE.md §5).
 */
export function buildCoverageRequirements(input: SchedulerInput): CoverageRequirements {
  // Turn the input lists into fast lookups: a Set of holiday dates, and a Map of date overrides
  // keyed "brandProcessId|date".
  const holidays = new Set(input.holidays.map((h) => h.date));
  const overrides = new Map(
    input.coverageOverrides.map((o) => [`${o.brandProcessId}|${o.date}`, o]),
  );
  const brandProcesses = [...input.brandProcesses].sort((a, b) => a.id.localeCompare(b.id));

  const requirements: CoverageRequirements = new Map();
  // For every day of the month, ask every brand-process how many people it needs. Only non-zero
  // needs are stored, so a closed day simply has no entry for that brand-process.
  for (const date of monthDays(input.month)) {
    const needed = new Map<string, number>();
    for (const bp of brandProcesses) {
      const staff = requiredStaff(bp, date, holidays, overrides.get(`${bp.id}|${date}`));
      if (staff > 0) needed.set(bp.id, staff);
    }
    requirements.set(date, needed);
  }
  return requirements;
}
