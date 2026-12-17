// [ENGINE · pure scheduling logic (no database, no UI)]
// The weekly-off rule in one place, so the generator, the validator and cover suggestions can never
// disagree about it (ASSUMPTIONS E2, E4, E8).

import type { MonthKey } from "@/lib/month";
import { weeksOfMonth } from "./dates";
import type { Employee, EntryStatus, ISODate } from "./types";

/** A week shorter than this (at a month edge) doesn't earn a weekly off (ASSUMPTIONS E4, D4). */
const MIN_DAYS_FOR_WEEKLY_OFF = 4;

/** The month's Monday–Sunday weeks that earn a weekly off. */
export function weeksWithWeeklyOff(month: MonthKey): ISODate[][] {
  return weeksOfMonth(month).filter((week) => week.length >= MIN_DAYS_FOR_WEEKLY_OFF);
}

/**
 * Must this public holiday stay a day off? Yes while the person has fewer weekly offs than they are
 * owed that week (typically: away the rest of it). Working the holiday would add a working day to a
 * week that is short of weekly offs, which breaks the hard weekly-off rule (ASSUMPTIONS E2, E8).
 */
export function holidayMustStayOff(
  month: MonthKey,
  person: Employee,
  date: ISODate,
  statusOn: (date: ISODate) => EntryStatus | undefined,
): boolean {
  // Only public holidays are in question. Find the week this holiday is in; a week that earns no
  // off has nothing to protect. Otherwise the holiday stays off while the person has fewer weekly
  // offs than they are owed.
  if (statusOn(date) !== "HOLIDAY") return false;
  const week = weeksWithWeeklyOff(month).find((days) => days.includes(date));
  if (!week) return false;
  return week.filter((day) => statusOn(day) === "WEEKLY_OFF").length < person.weeklyOffCount;
}
