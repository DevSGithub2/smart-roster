// [BACKEND · service]
// What: Manual changes to a saved roster: edit one cell, or apply a suggested cover person, then
//       report what changed.
// Why:  R7, E7, F1–F3: edits are re-checked with the same validateRoster used at generation.

import "server-only";
import { formatMonth, type MonthKey } from "@/lib/month";
import { isInMonth } from "@/lib/scheduler/dates";
import { conflictKey, diffConflicts, summarize, type RunSummary } from "@/lib/scheduler/summary";
import type { EntryStatus, ISODate, RosterEntry, ValidationResult } from "@/lib/scheduler/types";
import { validateRoster } from "@/lib/scheduler/validate";
import { loadSchedulerInput } from "@/server/db/monthData";
import {
  getRoster,
  getRosterEntries,
  markRosterDraft,
  replaceConflicts,
  saveManualEntry,
} from "@/server/db/rosters";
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
  employeeId: string;
  date: ISODate;
  status: EntryStatus;
  brandProcessIds: string[];
};

/** Change one employee-day and report the impact. */
export async function editCell(month: MonthKey, edit: CellEdit): Promise<EditImpact> {
  return applyEdit(month, edit.employeeId, edit.date, () => ({
    status: edit.status,
    // Only a WORK day can cover brand-processes; duplicates are removed and the list is sorted.
    brandProcessIds: edit.status === "WORK" ? [...new Set(edit.brandProcessIds)].sort() : [],
  }));
}

/** "Apply suggestion": put a suggested person on the brand-process that has a gap (F1). */
export async function assignCover(
  month: MonthKey,
  employeeId: string,
  date: ISODate,
  brandProcessId: string,
): Promise<EditImpact> {
  return applyEdit(month, employeeId, date, (current, before) => {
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
    // Add the brand-process to whatever the person already covers that day.
    const ids = current?.status === "WORK" ? current.brandProcessIds : [];
    return { status: "WORK", brandProcessIds: [...new Set([...ids, brandProcessId])].sort() };
  });
}

async function applyEdit(
  month: MonthKey,
  employeeId: string,
  date: ISODate,
  change: (
    current: RosterEntry | undefined,
    before: ValidationResult,
  ) => Pick<RosterEntry, "status" | "brandProcessIds">,
): Promise<EditImpact> {
  // Guards: the date must be in the month, the roster must exist, and the person must be active.
  if (!isInMonth(date, month))
    throw new RosterActionError(`${date} is not in ${formatMonth(month)}.`);
  const roster = await getRoster(month);
  if (!roster) throw new RosterActionError(`There is no roster for ${formatMonth(month)} yet.`);
  const [input, entries] = await Promise.all([
    loadSchedulerInput(month),
    getRosterEntries(roster.id),
  ]);
  if (!input.employees.some((e) => e.id === employeeId && e.active)) {
    throw new RosterActionError("That employee is not active.");
  }

  // Check the roster BEFORE the change, so the two results can be compared.
  const before = validateRoster(input, entries);
  // Build the changed cell (marked as a manual override) and swap it into a copy of the entries.
  // `.with()` returns a new array and leaves the original untouched.
  const index = entries.findIndex((e) => e.employeeId === employeeId && e.date === date);
  const next = change(entries[index], before);
  // Only active brand-processes can be saved. A server action is public, so a hand-made request
  // could send any id; and a cell may still list one paused since the roster was made.
  const activeIds = new Set(input.brandProcesses.filter((bp) => bp.active).map((bp) => bp.id));
  const updated: RosterEntry = {
    employeeId,
    date,
    status: next.status,
    brandProcessIds: next.brandProcessIds.filter((id) => activeIds.has(id)),
    isManualOverride: true,
  };
  const nextEntries = index >= 0 ? entries.with(index, updated) : [...entries, updated];
  // Check AGAIN after the change, then save the cell and the new conflicts, and move a published
  // roster back to draft.
  const after = validateRoster(input, nextEntries);
  await saveManualEntry(roster.id, updated);
  await replaceConflicts(roster.id, after.conflicts);
  await markRosterDraft(roster.id);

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
