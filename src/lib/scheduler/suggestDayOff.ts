// [ENGINE · pure scheduling logic (no database, no UI)]
// What: For a person who works too many days in a row (or misses a weekly off), finds the days they
//       could take off instead, and who would cover their work that day.
// Why:  Every red error should come with a way to fix it (C5, D8). A coverage gap already lists who
//       could cover it (suggestBackup.ts); a rest-rule error is about one person, so its fix is "give
//       them a day off, and let someone else cover". Each option is tried on a copy of the roster and
//       checked with the same validateRoster, so applying it is proven to clear the error without
//       creating a new one.

import { buildContext, restLimitOf, type SchedulerContext } from "./context";
import { OFF_STATUSES } from "./describe";
import { conflictKey } from "./summary";
import { entryKey, suggestCover, type EntryIndex } from "./suggestBackup";
import type { Conflict, ISODate, RosterEntry, SchedulerInput } from "./types";
import { reconcileRoster, validateRoster } from "./validate";
import { weeksWithWeeklyOff } from "./weeklyOffRule";
import { workRuns } from "./workRuns";

/** One way to fix the error: the day off, and who takes over each brand-process that day. */
export type DayOffOption = {
  date: ISODate;
  covers: { employeeId: string; brandProcessId: string }[];
};

/** The error types this fixes: both are solved by one more day off for the person. */
export const DAY_OFF_FIXABLE: ReadonlySet<Conflict["type"]> = new Set([
  "TOO_MANY_CONSECUTIVE_DAYS",
  "WEEKLY_OFF_MISSING",
]);

// At most this many options are shown: enough to choose from, short enough to read.
const MAX_OPTIONS = 3;

/**
 * Days the conflict's person could take off to clear it, best first (fewest cover changes, then the
 * earliest day). Empty when the conflict is of another type or no single day off works.
 */
export function suggestDayOff(
  input: SchedulerInput,
  rosterEntries: RosterEntry[],
  target: Conflict,
): DayOffOption[] {
  if (!DAY_OFF_FIXABLE.has(target.type) || !target.employeeId) return [];
  const personId = target.employeeId;
  const ctx = buildContext(input);
  // Judge the roster as the validator does (approved leave wins over a saved cell).
  const entries = reconcileRoster(input, rosterEntries);
  const index: EntryIndex = new Map(entries.map((e) => [entryKey(e.employeeId, e.date), e]));
  // The errors that exist now: an option may remove errors but must not add any.
  const errorsBefore = new Set(
    validateRoster(input, entries)
      .conflicts.filter((c) => c.severity === "error")
      .map(conflictKey),
  );
  const targetKey = conflictKey(target);

  const options: DayOffOption[] = [];
  for (const date of candidateDays(ctx, index, target)) {
    if (index.get(entryKey(personId, date))?.status !== "WORK") continue;
    const tried = tryDayOff(ctx, index, personId, date);
    if (!tried) continue;
    // Check the whole changed roster: the target error must be gone and no new error may appear.
    const errorsAfter = validateRoster(input, [...tried.entries.values()])
      .conflicts.filter((c) => c.severity === "error")
      .map(conflictKey);
    if (errorsAfter.includes(targetKey)) continue;
    if (errorsAfter.some((key) => !errorsBefore.has(key))) continue;
    options.push({ date, covers: tried.covers });
  }
  // Fewest people moved first; ties keep date order (the loop runs in date order).
  return options.sort((a, b) => a.covers.length - b.covers.length).slice(0, MAX_OPTIONS);
}

/** The days in which a day off would help: the stretch that is too long, or the week missing an off. */
function candidateDays(ctx: SchedulerContext, index: EntryIndex, target: Conflict): ISODate[] {
  const personId = target.employeeId!;
  if (target.type === "WEEKLY_OFF_MISSING") {
    // The conflict is dated on the first day of its week.
    return weeksWithWeeklyOff(ctx.input.month).find((week) => week[0] === target.date) ?? [];
  }
  // TOO_MANY_CONSECUTIVE_DAYS: the run that contains the conflict's date, inside this month.
  const person = ctx.employeeById.get(personId);
  if (!person) return [];
  const statusOn = (d: ISODate) => index.get(entryKey(personId, d))?.status;
  const run = workRuns(ctx.input.month, restLimitOf(ctx, person).carriedIn, statusOn).find(
    (r) => r.start <= target.date && target.date <= r.end,
  );
  if (!run) return [];
  const firstOfMonth = `${ctx.input.month}-01`;
  const days: ISODate[] = [];
  for (const entry of index.values()) {
    if (entry.employeeId !== personId) continue;
    if (entry.date >= run.start && entry.date >= firstOfMonth && entry.date <= run.end) {
      days.push(entry.date);
    }
  }
  return days.sort();
}

/**
 * The roster with the person off on `date`, and someone covering each of their brand-processes that
 * still needs a person. Undefined when one of them has nobody free to cover it.
 */
function tryDayOff(
  ctx: SchedulerContext,
  index: EntryIndex,
  personId: string,
  date: ISODate,
): { entries: EntryIndex; covers: DayOffOption["covers"] } | undefined {
  // Work on a copy, so the real roster is never changed.
  const copy: EntryIndex = new Map(index);
  const mine = copy.get(entryKey(personId, date))!;
  copy.set(entryKey(personId, date), {
    ...mine,
    status: "WEEKLY_OFF",
    brandProcessIds: [],
    isManualOverride: true,
  });

  const covers: DayOffOption["covers"] = [];
  for (const bpId of [...mine.brandProcessIds].sort()) {
    // Still covered by enough other people (e.g. a shared process with a spare person)? Then no
    // cover is needed for it.
    const required = ctx.required.get(date)?.get(bpId) ?? 0;
    if (coveringCount(copy, date, bpId) >= required) continue;
    // The best suggestion, worked out on the copy so earlier picks count against capacity.
    const best = suggestCover(ctx, copy, bpId, date)[0];
    if (!best) return undefined;
    const theirs = copy.get(entryKey(best.employeeId, date))!;
    copy.set(entryKey(best.employeeId, date), {
      ...theirs,
      status: "WORK",
      brandProcessIds: [...new Set([...theirs.brandProcessIds, bpId])].sort(),
      isManualOverride: true,
    });
    covers.push({ employeeId: best.employeeId, brandProcessId: bpId });
  }
  return { entries: copy, covers };
}

// How many people are working on a brand-process that day.
function coveringCount(index: EntryIndex, date: ISODate, bpId: string): number {
  let count = 0;
  for (const entry of index.values()) {
    if (entry.date !== date || OFF_STATUSES.has(entry.status)) continue;
    if (entry.brandProcessIds.includes(bpId)) count++;
  }
  return count;
}
