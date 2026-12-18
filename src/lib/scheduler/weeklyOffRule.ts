// [ENGINE · pure scheduling logic (no database, no UI)]
// The weekly-off rule in one place, so the generator, the validator and cover suggestions can never
// disagree about it (ASSUMPTIONS E2, E4, E8, E9).

import type { MonthKey } from "@/lib/month";
import { weeksOfMonth } from "./dates";
import type { Employee, EntryStatus, ISODate } from "./types";
import { workDaysAfter, workDaysBefore } from "./workRuns";

/** A week shorter than this (at a month edge) doesn't earn a weekly off (ASSUMPTIONS E4, D4). */
const MIN_DAYS_FOR_WEEKLY_OFF = 4;

/** The month's Monday–Sunday weeks that earn a weekly off. */
export function weeksWithWeeklyOff(month: MonthKey): ISODate[][] {
  return weeksOfMonth(month).filter((week) => week.length >= MIN_DAYS_FOR_WEEKLY_OFF);
}

/** The rest limit a holiday is checked against: the company maximum and the days carried in. */
export type RestLimit = { maxConsecutiveWorkDays: number; carriedIn: number };

/**
 * Must this public holiday stay a day off? Yes in either of two cases:
 *  - the person has fewer weekly offs than they are owed that week (typically: away the rest of it).
 *    Working the holiday would add a working day to a week that is short of weekly offs
 *    (ASSUMPTIONS E2, E8);
 *  - working it would join the days before and after into a stretch longer than the company limit
 *    (ASSUMPTIONS E9).
 */
export function holidayMustStayOff(
  month: MonthKey,
  person: Employee,
  date: ISODate,
  statusOn: (date: ISODate) => EntryStatus | undefined,
  rest: RestLimit,
): boolean {
  // Only public holidays are in question.
  if (statusOn(date) !== "HOLIDAY") return false;

  // Case 1: find the week this holiday is in; a week that earns no off has nothing to protect.
  // Otherwise the holiday stays off while the person has fewer weekly offs than they are owed.
  const week = weeksWithWeeklyOff(month).find((days) => days.includes(date));
  if (week && week.filter((day) => statusOn(day) === "WEEKLY_OFF").length < person.weeklyOffCount)
    return true;

  // Case 2: the days worked right before and right after, plus the holiday itself.
  const before = workDaysBefore(month, rest.carriedIn, date, statusOn);
  const after = workDaysAfter(month, date, statusOn);
  return before + 1 + after > rest.maxConsecutiveWorkDays;
}
