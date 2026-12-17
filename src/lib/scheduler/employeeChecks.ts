// [ENGINE · pure scheduling logic (no database, no UI)]
// Checks on each person's own schedule (D2, D6, D7):
//   OVER_CAPACITY, SHIFT_CLASH, WEEKLY_OFF_MISSING   -> hard rules, severity "error"
//   PREFERENCE_VIOLATED                              -> soft rule, severity "warning", with the reason

import type { SchedulerContext } from "./context";
import { formatDay, weekdayOf } from "./dates";
import { bpLabel, joinNames, people } from "./describe";
import { entryKey, type EntryIndex } from "./suggestBackup";
import type { Conflict, CoverageCell, Employee, ISODate } from "./types";
import { weeksWithWeeklyOff } from "./weeklyOffRule";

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

// Checks for each week: is the weekly-off count met (hard rule), and was a preferred off day given
// (soft preference)?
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
    const bps = entries.get(entryKey(person.id, date))?.brandProcessIds ?? [];
    const dayNames = joinNames(person.preferredOffDays.map((d) => WEEKDAY_NAME[d]));
    found.push(
      conflict({
        type: "PREFERENCE_VIOLATED",
        severity: "warning",
        date,
        employeeId: person.id,
        message: `${person.name} prefers ${dayNames} off but works ${formatDay(date)}: ${whyWorking(ctx, bps, date, coverage)}.`,
      }),
    );
  }
  return found;
}

// Run both checks for every active employee and return one flat list.
export function employeeConflicts(
  ctx: SchedulerContext,
  entries: EntryIndex,
  coverage: Map<string, CoverageCell>,
  days: ISODate[],
): Conflict[] {
  return ctx.employees.flatMap((person) => [
    ...dailyChecks(ctx, person, entries, days),
    ...weeklyChecks(ctx, person, entries, coverage),
  ]);
}
