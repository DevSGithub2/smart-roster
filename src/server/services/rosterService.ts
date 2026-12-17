// [BACKEND · service]
// What: Generate, validate and publish a month: load data -> run the engine -> save the result.
// Why:  Connects the database to the pure engine. No scheduling logic lives here, only the steps in
//       order.

import "server-only";
import { formatMonth, type MonthKey } from "@/lib/month";
import { earnedCompOffs } from "@/lib/scheduler/compOffs";
import { generateRoster } from "@/lib/scheduler/generate";
import { diffConflicts, summarize, type RunSummary } from "@/lib/scheduler/summary";
import type { RosterEntry, SchedulerInput, ValidationResult } from "@/lib/scheduler/types";
import { reconcileRoster, validateRoster } from "@/lib/scheduler/validate";
import { loadSchedulerInput } from "@/server/db/monthData";
import {
  getRoster,
  getRosterEntries,
  getStoredConflictKeys,
  publishRoster,
  replaceConflicts,
  saveDraftRoster,
  type RosterRow,
} from "@/server/db/rosters";

// The three roster actions (CLAUDE.md §8 steps 1, 6, 7). Each loads the month, runs the pure engine
// and saves the result; no scheduling logic lives here.

/** wasPublished: regenerating a published roster turns it back into a draft. */
export type GenerateSummary = RunSummary & { wasPublished: boolean };

export type ValidateSummary = RunSummary & { newConflicts: number; resolvedConflicts: number };

export type PublishOutcome =
  | { status: "needs_confirmation"; errors: number }
  | { status: "published"; errors: number; compOffs: number };

/** A roster action that can't run, with a message that is safe to show the manager. */
export class RosterActionError extends Error {}

/** Generate (or regenerate) the month's draft. Cells the manager edited are kept (ASSUMPTIONS W2). */
export async function generateMonth(month: MonthKey): Promise<GenerateSummary> {
  // Step 1: load the month's data and any existing roster, at the same time.
  const [input, existing] = await Promise.all([loadSchedulerInput(month), getRoster(month)]);
  // Step 2: if a roster already exists, keep the cells the manager edited by hand.
  const lockedEntries = existing
    ? (await getRosterEntries(existing.id)).filter((e) => e.isManualOverride)
    : [];
  // Step 3: run the pure engine. Step 4: save the result as this month's draft.
  const result = generateRoster(input, { lockedEntries });
  await saveDraftRoster(month, result.entries, result.conflicts);
  return {
    ...summarize(result.coverage, result.conflicts),
    wasPublished: existing?.status === "published",
  };
}

type StoredRoster = {
  roster: RosterRow;
  input: SchedulerInput;
  entries: RosterEntry[];
  result: ValidationResult;
};

/** The saved roster, re-checked against today's data (leaves, rules, assignments may have changed). */
async function checkStoredRoster(month: MonthKey): Promise<StoredRoster> {
  // No roster yet: stop with a message the manager can act on.
  const roster = await getRoster(month);
  if (!roster) {
    throw new RosterActionError(
      `There is no roster for ${formatMonth(month)} yet. Generate it first.`,
    );
  }
  const [input, entries] = await Promise.all([
    loadSchedulerInput(month),
    getRosterEntries(roster.id),
  ]);
  // Re-check the saved cells against today's data (new leave, changed rules).
  return { roster, input, entries, result: validateRoster(input, entries) };
}

/** Re-check the saved roster, save the conflicts and report what changed since the last check (R6, R7, F3). */
export async function validateMonth(month: MonthKey): Promise<ValidateSummary> {
  const { roster, result } = await checkStoredRoster(month);
  // Read the last saved conflicts, save the new ones, then report the difference.
  const before = await getStoredConflictKeys(roster.id);
  await replaceConflicts(roster.id, result.conflicts);
  return {
    ...summarize(result.coverage, result.conflicts),
    ...diffConflicts(before, result.conflicts),
  };
}

/** Publish the roster. Open errors need explicit confirmation: never publish an invalid roster silently. */
export async function publishMonth(
  month: MonthKey,
  confirmErrors: boolean,
): Promise<PublishOutcome> {
  const { roster, input, entries, result } = await checkStoredRoster(month);
  const { errors } = summarize(result.coverage, result.conflicts);
  // Safety gate: with open errors, ask the browser to confirm first (it opens a dialog) instead of
  // publishing.
  if (errors > 0 && !confirmErrors) return { status: "needs_confirmation", errors };

  // Credit a comp-off to everyone rostered on a public holiday, then publish, all in one
  // transaction. The comp-offs come from the reconciled roster (the one the checker judged), so
  // someone whose leave on a holiday was approved after generation doesn't earn one.
  const compOffs = earnedCompOffs(reconcileRoster(input, entries), input.holidays);
  await publishRoster(roster.id, result.conflicts, errors > 0, compOffs);
  return { status: "published", errors, compOffs: compOffs.length };
}
