// [ENGINE · pure scheduling logic (no database, no UI)]
// Checks on each person's own schedule (D2, D6, D7):
//   OVER_CAPACITY, SHIFT_CLASH, WEEKLY_OFF_MISSING   -> hard rules, severity "error"
//   TOO_MANY_CONSECUTIVE_DAYS                        -> hard rule, severity "error"
//   PREFERENCE_VIOLATED                              -> soft rule, severity "warning", with the reason

import { restLimitOf, type SchedulerContext } from "./context";
import { addDays, formatDay, monthDays, weekdayOf } from "./dates";
import { bpLabel, joinNames, people } from "./describe";
import { entryKey, type EntryIndex } from "./suggestBackup";
import type { Conflict, CoverageCell, Employee, ISODate } from "./types";
import { weeksWithWeeklyOff } from "./weeklyOffRule";
import { workRuns } from "./workRuns";

// Full day names for messages ("prefers Sunday off").
const WEEKDAY_NAME = {
  MON: "Monday",
  TUE: "Tuesday",
  WED: "Wednesday",
  THU: "Thursday",
  FRI: "Friday",
  SAT: "Saturday",
  SUN: "Sunday",
} as const;

// Builder: fill in the fields a person-level conflict doesn't use (no brand-process, no
// candidates).
function conflict(
  partial: Pick<Conflict, "type" | "severity" | "date" | "message"> & Partial<Conflict>,
): Conflict {
  return { brandProcessId: null, employeeId: null, candidates: [], ...partial };
}

// Checks for each single day: too many brand-processes (OVER_CAPACITY) and two different shifts
// (SHIFT_CLASH). Both are hard rules, so both are errors.
function dailyChecks(
  ctx: SchedulerContext,
  person: Employee,
  entries: EntryIndex,
  days: ISODate[],
): Conflict[] {
  const found: Conflict[] = [];
  for (const date of days) {
    const bps = entries.get(entryKey(person.id, date))?.brandProcessIds ?? [];
    if (bps.length > person.maxBrandProcessesPerDay) {
      found.push(
        conflict({
          type: "OVER_CAPACITY",
          severity: "error",
          date,
          employeeId: person.id,
          message: `${person.name} covers ${bps.length} brand-processes on ${formatDay(date)}, more than their daily limit of ${person.maxBrandProcessesPerDay}: ${joinNames(bps.map((id) => bpLabel(ctx, id)))}.`,
        }),
      );
    }
    // The distinct shifts of everything they cover that day; more than one is a clash.
    const shifts = [...new Set(bps.map((id) => ctx.brandProcessById.get(id)?.shift ?? "?"))];
    if (shifts.length > 1) {
      found.push(
        conflict({
          type: "SHIFT_CLASH",
          severity: "error",
          date,
          employeeId: person.id,
          message: `${person.name} is rostered on ${joinNames(shifts)} shifts on ${formatDay(date)}; one person can work only one shift a day.`,
        }),
      );
    }
  }
  return found;
}

/** Why someone works their preferred day: the brand-processes that needed them. */
function whyWorking(
  ctx: SchedulerContext,
  bps: string[],
  date: ISODate,
  coverage: Map<string, CoverageCell>,
): string {
  if (bps.length === 0) return "they were kept on duty as a backup";
  const needed = bps.map((id) => {
    const cell = coverage.get(`${date}|${id}`);
    const tight = cell && cell.assigned.length <= cell.required;
    return tight
      ? `${bpLabel(ctx, id)} needs ${people(cell.required)}`
      : `covering ${bpLabel(ctx, id)}`;
  });
  return `${joinNames(needed)} that day (client coverage takes priority)`;
}

// Would giving the preferred day off (and taking the off they have elsewhere in that week back to
// work) leave a stretch longer than the limit? If so, the days-in-a-row rule is why the preference
// was not met, not client coverage. The roster is judged as it stands and as it would be after the
// swap; only a stretch the swap adds counts.
function limitBlocksPreferredDay(
  ctx: SchedulerContext,
  person: Employee,
  entries: EntryIndex,
  week: ISODate[],
  preferredDay: ISODate,
): boolean {
  const { maxConsecutiveWorkDays: max, carriedIn } = restLimitOf(ctx, person);
  const actual = (d: ISODate) => entries.get(entryKey(person.id, d))?.status;
  const swappedOff = week.find((d) => actual(d) === "WEEKLY_OFF");
  const swapped = (d: ISODate) =>
    d === preferredDay ? "WEEKLY_OFF" : d === swappedOff ? "WORK" : actual(d);
  const tooLong = (statusOn: typeof actual) =>
    workRuns(ctx.input.month, carriedIn, statusOn).filter((run) => run.days > max).length;
  return swappedOff !== undefined && tooLong(swapped) > tooLong(actual);
}

// Why a preferred day is not an off day. Client coverage is named first: if the brand-processes they
// work that day have no one to spare, that alone settles it (D7). Otherwise, if the days-in-a-row
// limit would be broken, that is the reason. Failing both, they were on duty as a backup.
function whyNotOff(
  ctx: SchedulerContext,
  person: Employee,
  entries: EntryIndex,
  coverage: Map<string, CoverageCell>,
  week: ISODate[],
  date: ISODate,
): string {
  const bps = entries.get(entryKey(person.id, date))?.brandProcessIds ?? [];
  const nobodySpare = bps.some((id) => {
    const cell = coverage.get(`${date}|${id}`);
    return cell !== undefined && cell.assigned.length <= cell.required;
  });
  if (!nobodySpare && limitBlocksPreferredDay(ctx, person, entries, week, date))
    return `giving them that day off would leave more than ${ctx.input.maxConsecutiveWorkDays} days in a row without a rest day (the company limit)`;
  return whyWorking(ctx, bps, date, coverage);
}

// Checks for each week: is the weekly-off count met (hard rule), and was a preferred off day given
// (soft preference)? When it was not, the note says why: the days-in-a-row limit or client coverage.
function weeklyChecks(
  ctx: SchedulerContext,
  person: Employee,
  entries: EntryIndex,
  coverage: Map<string, CoverageCell>,
): Conflict[] {
  const found: Conflict[] = [];
  for (const week of weeksWithWeeklyOff(ctx.input.month)) {
    const status = (d: ISODate) => entries.get(entryKey(person.id, d))?.status;

    const offs = week.filter((d) => status(d) === "WEEKLY_OFF").length;
    // Only flag a missing off if the person had a day that could have been one (a WORK day).
    // Someone on leave all week isn't missing anything.
    const couldBeOff = week.filter(
      (d) => status(d) === "WORK" || status(d) === "WEEKLY_OFF",
    ).length;
    if (offs < person.weeklyOffCount && couldBeOff > offs) {
      found.push(
        conflict({
          type: "WEEKLY_OFF_MISSING",
          severity: "error",
          date: week[0],
          employeeId: person.id,
          message: `${person.name} has ${offs} of ${person.weeklyOffCount} weekly off${person.weeklyOffCount === 1 ? "" : "s"} in the week of ${formatDay(week[0])} – ${formatDay(week[week.length - 1])}.`,
        }),
      );
    }

    // The person's preferred days that fall in this week.
    const preferred = week.filter((d) => person.preferredOffDays.includes(weekdayOf(d)));
    // Satisfied if any preferred day is already a day off of any kind.
    if (preferred.length === 0 || preferred.some((d) => status(d) !== "WORK")) continue;
    const date = preferred[0];
    const dayNames = joinNames(person.preferredOffDays.map((d) => WEEKDAY_NAME[d]));
    found.push(
      conflict({
        type: "PREFERENCE_VIOLATED",
        severity: "warning",
        date,
        employeeId: person.id,
        message: `${person.name} prefers ${dayNames} off but works ${formatDay(date)}: ${whyNotOff(ctx, person, entries, coverage, week, date)}.`,
      }),
    );
  }
  return found;
}

// Checks the stretches of working days: more days in a row than the company limit is an error.
// One conflict per stretch, dated on the first day over the limit (or the first of the month when
// the stretch is already over the limit by then, because it began in the previous month).
function restChecks(ctx: SchedulerContext, person: Employee, entries: EntryIndex): Conflict[] {
  const { maxConsecutiveWorkDays: max, carriedIn } = restLimitOf(ctx, person);
  const statusOn = (d: ISODate) => entries.get(entryKey(person.id, d))?.status;
  const firstOfMonth = monthDays(ctx.input.month)[0];
  return workRuns(ctx.input.month, carriedIn, statusOn)
    .filter((run) => run.days > max)
    .map((run) => {
      const overLimit = addDays(run.start, max);
      const note =
        run.carriedIn > 0
          ? `, counting ${run.carriedIn} day${run.carriedIn === 1 ? "" : "s"} at the end of the previous month`
          : "";
      return conflict({
        type: "TOO_MANY_CONSECUTIVE_DAYS",
        severity: "error",
        date: overLimit < firstOfMonth ? firstOfMonth : overLimit,
        employeeId: person.id,
        message: `${person.name} works ${run.days} days in a row (${formatDay(run.start)} – ${formatDay(run.end)}${note}), over the limit of ${max}. Give them a day off in that stretch.`,
      });
    });
}

// Run all the checks for every active employee and return one flat list.
export function employeeConflicts(
  ctx: SchedulerContext,
  entries: EntryIndex,
  coverage: Map<string, CoverageCell>,
  days: ISODate[],
): Conflict[] {
  return ctx.employees.flatMap((person) => [
    ...dailyChecks(ctx, person, entries, days),
    ...weeklyChecks(ctx, person, entries, coverage),
    ...restChecks(ctx, person, entries),
  ]);
}
