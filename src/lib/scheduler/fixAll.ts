// [ENGINE · pure function]
// What: Plans "Fix all": works through the open red errors one at a time, earliest day first, and
//       for each one tries the engine's own fixes in their ranked order: a suggested cover person
//       for a gap, or a day off with cover for too many days in a row. A fix is kept only if, after
//       re-checking the whole roster, that error is gone and no new error has appeared. Errors with
//       no such fix are left for the manager, with the reason.
// Why:  PDF §3C/§3D: resolve what can be resolved automatically and clearly flag the rest. The
//       manager still decides: this only plans; the Overview shows the plan before anything is
//       saved, and the saved changes are ordinary hand edits. Pure, so it is unit-tested.

import { conflictKey } from "./summary";
import { DAY_OFF_FIXABLE, suggestDayOff } from "./suggestDayOff";
import type { Conflict, ConflictType, RosterEntry, SchedulerInput } from "./types";
import { validateRoster } from "./validate";

/** Gaps a cover person can fill (the "Assign" fix on the Overview). */
export const COVERAGE_GAP_TYPES: ReadonlySet<ConflictType> = new Set([
  "NO_COVERAGE",
  "UNDER_MIN_STAFF",
  "OFF_OR_LEAVE_ON_REQUIRED_DAY",
]);

/** One cell's new contents. */
export type CellChange = Pick<RosterEntry, "employeeId" | "date" | "status" | "brandProcessIds">;

/** One fix the plan makes, in words the Overview can show. */
export type FixStep =
  | { kind: "cover"; date: string; employeeId: string; brandProcessId: string; fixes: string }
  | {
      kind: "dayOff";
      date: string;
      employeeId: string;
      covers: { employeeId: string; brandProcessId: string }[];
      fixes: string;
    };

export type FixAllPlan = {
  steps: FixStep[];
  /** The cells to save, in order (covers before a day off), one per employee-day. */
  changes: CellChange[];
  errorsBefore: number;
  /** Red errors still open after the plan: no fix clears them without creating another. */
  remaining: Conflict[];
};

// A safety stop: each kept fix clears at least one error, so this is never reached in practice.
const MAX_STEPS = 100;

/** The plan for this roster. Deterministic: the same roster always gives the same plan. */
export function planFixAll(input: SchedulerInput, entries: RosterEntry[]): FixAllPlan {
  let current = entries;
  let result = validateRoster(input, current);
  const errorsBefore = result.conflicts.filter((c) => c.severity === "error").length;
  const steps: FixStep[] = [];
  const changes: CellChange[] = [];
  // Errors already tried with no fix that works; they stay for the manager.
  const stuck = new Set<string>();

  for (let i = 0; i < MAX_STEPS; i++) {
    const errors = result.conflicts.filter((c) => c.severity === "error");
    const target = errors
      .filter((c) => !stuck.has(conflictKey(c)))
      .sort(
        (a, b) => a.date.localeCompare(b.date) || conflictKey(a).localeCompare(conflictKey(b)),
      )[0];
    if (!target) break;

    const errorKeys = new Set(errors.map(conflictKey));
    let kept = false;
    for (const option of optionsFor(input, current, target)) {
      const next = applyCells(current, option.cells);
      const after = validateRoster(input, next);
      const afterErrors = after.conflicts.filter((c) => c.severity === "error");
      // Kept only if the target is gone and nothing new went red.
      const cleared = !afterErrors.some((c) => conflictKey(c) === conflictKey(target));
      const noneNew = afterErrors.every((c) => errorKeys.has(conflictKey(c)));
      if (cleared && noneNew) {
        current = next;
        result = after;
        steps.push(option.step);
        changes.push(...option.cells);
        kept = true;
        break;
      }
    }
    if (!kept) stuck.add(conflictKey(target));
  }

  return {
    steps,
    changes: lastPerCell(changes),
    errorsBefore,
    remaining: result.conflicts.filter((c) => c.severity === "error"),
  };
}

/** The engine's fixes for one error, best first, each as the cells it changes. */
function optionsFor(
  input: SchedulerInput,
  entries: RosterEntry[],
  target: Conflict,
): { step: FixStep; cells: CellChange[] }[] {
  if (COVERAGE_GAP_TYPES.has(target.type) && target.brandProcessId) {
    const bpId = target.brandProcessId;
    return target.candidates.map((c) => ({
      step: {
        kind: "cover",
        date: target.date,
        employeeId: c.employeeId,
        brandProcessId: bpId,
        fixes: target.message,
      },
      cells: [addCover(entries, c.employeeId, target.date, bpId)],
    }));
  }
  if (DAY_OFF_FIXABLE.has(target.type) && target.employeeId) {
    const personId = target.employeeId;
    return suggestDayOff(input, entries, target).map((o) => ({
      step: {
        kind: "dayOff",
        date: o.date,
        employeeId: personId,
        covers: o.covers,
        fixes: target.message,
      },
      // Covers first, the day off last (the order the Overview's "Give day off" saves in).
      cells: [
        ...o.covers.map((c) => addCover(entries, c.employeeId, o.date, c.brandProcessId)),
        { employeeId: personId, date: o.date, status: "WEEKLY_OFF", brandProcessIds: [] },
      ],
    }));
  }
  return [];
}

/** One person's cell with a brand-process added to whatever they already cover that day. */
export function addCover(
  entries: RosterEntry[],
  employeeId: string,
  date: string,
  brandProcessId: string,
): CellChange {
  const current = entries.find((e) => e.employeeId === employeeId && e.date === date);
  const ids = current?.status === "WORK" ? current.brandProcessIds : [];
  return {
    employeeId,
    date,
    status: "WORK",
    brandProcessIds: [...new Set([...ids, brandProcessId])].sort(),
  };
}

/** The roster with these cells replaced (as hand edits). */
function applyCells(entries: RosterEntry[], cells: CellChange[]): RosterEntry[] {
  let next = entries;
  for (const cell of cells) {
    const index = next.findIndex((e) => e.employeeId === cell.employeeId && e.date === cell.date);
    const entry = { ...cell, isManualOverride: true };
    next = index >= 0 ? next.with(index, entry) : [...next, entry];
  }
  return next;
}

/** One change per employee-day: a cell changed twice keeps its final contents, at its last place. */
function lastPerCell(changes: CellChange[]): CellChange[] {
  const last = new Map<string, number>();
  changes.forEach((c, i) => last.set(`${c.employeeId}|${c.date}`, i));
  return changes.filter((c, i) => last.get(`${c.employeeId}|${c.date}`) === i);
}
