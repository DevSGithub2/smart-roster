import "server-only";
import { formatMonth, type MonthKey } from "@/lib/month";
import { isInMonth } from "@/lib/scheduler/dates";
import { conflictKey, diffConflicts, summarize, type RunSummary } from "@/lib/scheduler/summary";
import type { EntryStatus, ISODate, RosterEntry } from "@/lib/scheduler/types";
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
  return applyEdit(month, employeeId, date, (current) => {
    // Suggestions only name people who are working or on a public holiday (they earn a comp-off).
    if (current && current.status !== "WORK" && current.status !== "HOLIDAY") {
      throw new RosterActionError(
        "That person is no longer free that day. Re-check the conflicts.",
      );
    }
    const ids = current?.status === "WORK" ? current.brandProcessIds : [];
    return { status: "WORK", brandProcessIds: [...new Set([...ids, brandProcessId])].sort() };
  });
}

async function applyEdit(
  month: MonthKey,
  employeeId: string,
  date: ISODate,
  change: (current: RosterEntry | undefined) => Pick<RosterEntry, "status" | "brandProcessIds">,
): Promise<EditImpact> {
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

  const index = entries.findIndex((e) => e.employeeId === employeeId && e.date === date);
  const updated: RosterEntry = {
    employeeId,
    date,
    ...change(entries[index]),
    isManualOverride: true,
  };
  const nextEntries = index >= 0 ? entries.with(index, updated) : [...entries, updated];

  const before = validateRoster(input, entries);
  const after = validateRoster(input, nextEntries);
  await saveManualEntry(roster.id, updated);
  await replaceConflicts(roster.id, after.conflicts);
  await markRosterDraft(roster.id);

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
