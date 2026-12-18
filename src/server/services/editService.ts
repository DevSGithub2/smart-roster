// [BACKEND · service]
// What: Manual changes to a saved roster: edit one cell, apply a suggested cover person, or give
//       someone a day off with cover (the fix for "too many days in a row"), then report what changed.
// Why:  R7, E7, F1–F3: edits are re-checked with the same validateRoster used at generation.

import "server-only";
import { formatMonth, type MonthKey } from "@/lib/month";
import { absenceOn, buildAbsences } from "@/lib/scheduler/availability";
import { formatDay, isInMonth } from "@/lib/scheduler/dates";
import { conflictKey, diffConflicts, summarize, type RunSummary } from "@/lib/scheduler/summary";
import { suggestDayOff } from "@/lib/scheduler/suggestDayOff";
import type {
  AbsenceReason,
  EntryStatus,
  ISODate,
  RosterEntry,
  SchedulerInput,
  ValidationResult,
} from "@/lib/scheduler/types";
import { validateRoster } from "@/lib/scheduler/validate";
import { loadSchedulerInput } from "@/server/db/monthData";
import { getRoster, getRosterEntries, saveManualEdit, StaleRosterError } from "@/server/db/rosters";
import { RosterActionError } from "./rosterService";

// Manual changes to a saved roster (E7, R7, F1–F3). Each edit is validated with the same
// validateRoster as generation, and the manager sees exactly what it fixed and what it broke.

export type EditImpact = RunSummary & {
  newConflicts: number;
  resolvedConflicts: number;
  /** The first few new problems, in words, so the toast can explain them. */
  newMessages: string[];
};

export type CellEdit = {
  /** The roster version the page was drawn from; an edit on an older page is refused. */
  rosterVersion: number;
  employeeId: string;
  date: ISODate;
  status: EntryStatus;
  brandProcessIds: string[];
};

/** A cell's new contents: what the manager changes. The rest of the entry is filled in here. */
type CellChange = Pick<RosterEntry, "employeeId" | "date" | "status" | "brandProcessIds">;

/** Change one employee-day and report the impact. */
export async function editCell(month: MonthKey, edit: CellEdit): Promise<EditImpact> {
  return applyChanges(month, edit.rosterVersion, () => [
    {
      employeeId: edit.employeeId,
      date: edit.date,
      status: edit.status,
      // Only a WORK day can cover brand-processes; duplicates are removed and the list is sorted.
      brandProcessIds: edit.status === "WORK" ? [...new Set(edit.brandProcessIds)].sort() : [],
    },
  ]);
}

/** "Apply suggestion": put a suggested person on the brand-process that has a gap (F1). */
export async function assignCover(
  month: MonthKey,
  rosterVersion: number,
  employeeId: string,
  date: ISODate,
  brandProcessId: string,
): Promise<EditImpact> {
  return applyChanges(month, rosterVersion, (_input, entries, before) => {
    // The page may be out of date (new leave, another edit), so re-check against today's data: the
    // gap must still be open and the person still one of its suggestions, who are always free to
    // take it without breaking another rule.
    const gap = before.conflicts.find(
      (c) => c.date === date && c.brandProcessId === brandProcessId,
    );
    if (!gap) throw new RosterActionError("That gap is already covered. Re-check the conflicts.");
    if (!gap.candidates.some((c) => c.employeeId === employeeId)) {
      throw new RosterActionError(
        "That person is no longer free that day. Re-check the conflicts.",
      );
    }
    return [addCover(entries, employeeId, date, brandProcessId)];
  });
}

/**
 * The fix for "too many days in a row" or "weekly off missing": the person gets `date` off, and the
 * people the engine picked (suggestDayOff.ts) take over their work that day. The options are worked
 * out again from today's data, so a stale page can't apply one that no longer holds.
 */
export async function giveDayOff(
  month: MonthKey,
  rosterVersion: number,
  employeeId: string,
  date: ISODate,
): Promise<EditImpact> {
  return applyChanges(month, rosterVersion, (input, entries, before) => {
    const option = before.conflicts
      .filter((c) => c.employeeId === employeeId)
      .flatMap((c) => suggestDayOff(input, entries, c))
      .find((o) => o.date === date);
    if (!option) {
      throw new RosterActionError(
        "That day off no longer fixes the problem (the roster has changed). Re-check the conflicts.",
      );
    }
    // Covers first, the day off last: if saving stops half way, the roster only has extra cover.
    return [
      ...option.covers.map((c) => addCover(entries, c.employeeId, date, c.brandProcessId)),
      { employeeId, date, status: "WEEKLY_OFF", brandProcessIds: [] },
    ];
  });
}

/** One person's cell with a brand-process added to whatever they already cover that day. */
function addCover(
  entries: RosterEntry[],
  employeeId: string,
  date: ISODate,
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

// How each kind of absence reads in "<name> <phrase> on <day>".
const AWAY_PHRASE: Record<AbsenceReason, string> = {
  LEAVE: "has approved leave",
  COMP_OFF: "has an approved comp-off",
  UNAVAILABLE: "is marked unavailable",
};

/**
 * Approved leave, a comp-off or an unavailable day is a hard fact (W2): the roster would show the
 * person away whatever is saved in the cell. So an edit that sets them to WORK that day is refused
 * with the reason, instead of being saved and silently having no effect.
 */
function assertNotAway(input: SchedulerInput, employeeId: string, date: ISODate): void {
  const reason = absenceOn(buildAbsences(input), employeeId, date);
  if (!reason) return;
  const name = input.employees.find((e) => e.id === employeeId)?.name ?? "That person";
  throw new RosterActionError(
    `${name} ${AWAY_PHRASE[reason]} on ${formatDay(date)}, so they cannot be set to work. Change the leave first, under Leaves & comp-offs.`,
  );
}

/**
 * Loads the roster, works out the changed cells, checks them, saves them one by one (each save is
 * one transaction with its own re-check), and reports the impact of all of them together.
 */
async function applyChanges(
  month: MonthKey,
  rosterVersion: number,
  plan: (input: SchedulerInput, entries: RosterEntry[], before: ValidationResult) => CellChange[],
): Promise<EditImpact> {
  const roster = await getRoster(month);
  if (!roster) throw new RosterActionError(`There is no roster for ${formatMonth(month)} yet.`);
  const [input, entries] = await Promise.all([
    loadSchedulerInput(month),
    getRosterEntries(roster.id),
  ]);
  // Check the roster BEFORE the change, so the two results can be compared.
  const before = validateRoster(input, entries);
  const changes = plan(input, entries, before);

  // Guards for every changed cell: in the month, an active person, and not set to work while away.
  // Only active brand-processes are kept: a server action is public, so a hand-made request could
  // send any id, and a cell may still list one paused since the roster was made.
  const activeIds = new Set(input.brandProcesses.filter((bp) => bp.active).map((bp) => bp.id));
  const cells: RosterEntry[] = changes.map((change) => {
    if (!isInMonth(change.date, month))
      throw new RosterActionError(`${change.date} is not in ${formatMonth(month)}.`);
    if (!input.employees.some((e) => e.id === change.employeeId && e.active)) {
      throw new RosterActionError("That employee is not active.");
    }
    if (change.status === "WORK") assertNotAway(input, change.employeeId, change.date);
    return {
      ...change,
      brandProcessIds: change.brandProcessIds.filter((id) => activeIds.has(id)),
      isManualOverride: true,
    };
  });

  // Save each cell with the conflicts of the roster as it stands after it. Each save checks the
  // version and returns the next one; if the roster changed since this page was drawn, nothing is
  // saved and the manager is asked to reload.
  let current = entries;
  let version = rosterVersion;
  let after = before;
  try {
    for (const cell of cells) {
      const index = current.findIndex(
        (e) => e.employeeId === cell.employeeId && e.date === cell.date,
      );
      // `.with()` returns a new array and leaves the original untouched.
      current = index >= 0 ? current.with(index, cell) : [...current, cell];
      after = validateRoster(input, current);
      version = await saveManualEdit(roster.id, version, cell, after.conflicts);
    }
  } catch (error) {
    if (error instanceof StaleRosterError) {
      throw new RosterActionError(
        "The roster was changed by someone else since you opened this page. Reload the page to see the latest roster, then make your change again.",
      );
    }
    throw error;
  }

  // Report the impact: the totals, how many conflicts were fixed or created, and the wording of up
  // to 3 new ones.
  const known = new Set(before.conflicts.map(conflictKey));
  return {
    ...summarize(after.coverage, after.conflicts),
    ...diffConflicts(before.conflicts, after.conflicts),
    newMessages: after.conflicts
      .filter((c) => !known.has(conflictKey(c)))
      .slice(0, 3)
      .map((c) => c.message),
  };
}
