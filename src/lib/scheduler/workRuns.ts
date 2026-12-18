// [ENGINE · pure scheduling logic (no database, no UI)]
// What: "Days worked in a row", defined once: counting runs of working days, including the days
//       carried in from the end of the previous month.
// Why:  The generator (to avoid long runs), the validator (to report them) and the holiday rule (to
//       not extend one) must all count the same way, or they would disagree about a roster.
//
// What counts as a working day: only WORK (on duty, whether or not they are assigned a brand-process
// that day). A weekly off, leave, comp-off, unavailable day and a public holiday are all rest days
// and end a run.

import type { MonthKey } from "@/lib/month";
import { addDays, monthDays } from "./dates";
import type { EntryStatus, ISODate, RosterEntry } from "./types";

/** How many days at the end of the previous month are looked at (a longer run is cut off here). */
export const CARRY_WINDOW_DAYS = 14;

/** Looks up a person's status on a date. `undefined` = not decided; callers decide what that means. */
export type StatusOn = (date: ISODate) => EntryStatus | undefined;

const isWorking = (status: EntryStatus | undefined): boolean => status === "WORK";

/** One stretch of consecutive working days. `start` can lie in the previous month. */
export type WorkRun = { start: ISODate; end: ISODate; days: number; carriedIn: number };

const firstDayOf = (month: MonthKey): ISODate => `${month}-01`;

/**
 * Working days in a row immediately BEFORE `date` (not counting `date`), looking back through the
 * month and then into the days carried in from the previous month.
 */
export function workDaysBefore(
  month: MonthKey,
  carriedIn: number,
  date: ISODate,
  statusOn: StatusOn,
): number {
  let count = 0;
  // ISO dates compare correctly as text, so `>=` walks back until the first of the month.
  for (let day = addDays(date, -1); day >= firstDayOf(month); day = addDays(day, -1)) {
    if (!isWorking(statusOn(day))) return count;
    count++;
  }
  // Reached the start of the month without a rest day: the run continues into the previous month.
  return count + carriedIn;
}

/**
 * Working days in a row immediately AFTER `date` (not counting `date`), to the end of the month.
 * Days of the next month are unknown here, so a run is only counted as far as the month goes.
 */
export function workDaysAfter(month: MonthKey, date: ISODate, statusOn: StatusOn): number {
  const last = monthDays(month).at(-1)!;
  let count = 0;
  for (let day = addDays(date, 1); day <= last; day = addDays(day, 1)) {
    if (!isWorking(statusOn(day))) break;
    count++;
  }
  return count;
}

/**
 * Every run of working days in the month, in date order. A run that starts on the first of the
 * month includes the `carriedIn` days worked right before it (its `start` is then in the previous
 * month), and a run to the last day of the month is reported as far as the month goes.
 */
export function workRuns(month: MonthKey, carriedIn: number, statusOn: StatusOn): WorkRun[] {
  const runs: WorkRun[] = [];
  let current: WorkRun | undefined;
  for (const date of monthDays(month)) {
    if (isWorking(statusOn(date))) {
      if (current) {
        current.end = date;
        current.days++;
      } else {
        // Only the run touching the first of the month carries days in from the month before.
        const carried = date === firstDayOf(month) ? carriedIn : 0;
        current = {
          start: addDays(date, -carried),
          end: date,
          days: carried + 1,
          carriedIn: carried,
        };
      }
    } else if (current) {
      runs.push(current);
      current = undefined;
    }
  }
  if (current) runs.push(current);
  return runs;
}

/**
 * For each person, how many working days in a row end on `lastDay`: the "carried in" count for the
 * next month. Someone with no entry on `lastDay`, or on a rest day, carries 0. Only entries from the
 * last CARRY_WINDOW_DAYS are needed.
 */
export function trailingWorkRuns(entries: RosterEntry[], lastDay: ISODate): Record<string, number> {
  const statusByDay = new Map<string, EntryStatus>();
  const people = new Set<string>();
  for (const entry of entries) {
    statusByDay.set(`${entry.employeeId}|${entry.date}`, entry.status);
    people.add(entry.employeeId);
  }

  const carried: Record<string, number> = {};
  for (const person of [...people].sort()) {
    let days = 0;
    for (let i = 0; i < CARRY_WINDOW_DAYS; i++) {
      const status = statusByDay.get(`${person}|${addDays(lastDay, -i)}`);
      if (!isWorking(status)) break;
      days++;
    }
    if (days > 0) carried[person] = days;
  }
  return carried;
}
