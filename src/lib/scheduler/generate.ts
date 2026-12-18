// [ENGINE · pure scheduling logic (no database, no UI)]
// generateRoster(input): builds a month's roster. Pure and deterministic: same input, same roster.
//
// Phases (CLAUDE.md §8):
//   1. manager-locked cells are kept as they are, unless the person is now away that day (W2)
//   2. approved leave, comp-offs and unavailable days (hard)
//   3. days with nothing to cover become a holiday or a weekly off (E3)
//   4. remaining weekly offs, chosen by coverage cost and preference (D7)
//   5. work: own brand-processes first, then listed backups for any shortfall (D1)
//   6. a backup's closed own day nobody needed them on becomes their weekly off (E3)
// The generator never judges its own output: the same validateRoster() that checks manual edits
// checks the generated roster, so gaps and broken rules are always reported the same way.

import { earnedCompOffs } from "./compOffs";
import { buildContext } from "./context";
import { monthDays } from "./dates";
import { validateRoster } from "./validate";
import { RosterPlan } from "./plan";
import { assignWork } from "./assignWork";
import { markDaysWithoutWork, planWeeklyOffs, settleIdleClosedDays } from "./weeklyOffs";
import type { GenerateOptions, GeneratedRoster, RosterEntry, SchedulerInput } from "./types";

// The engine's entry point. Input: everything about one month. Options: cells the manager edited by
// hand, which must survive regeneration. Output: the roster entries, plus coverage, conflicts and
// comp-offs earned.
export function generateRoster(
  input: SchedulerInput,
  options: GenerateOptions = {},
): GeneratedRoster {
  // Setup: build the lookups once (who covers what, which days need cover, who is away), an empty
  // grid to fill in, the month's dates, and the set of active employees.
  const ctx = buildContext(input);
  const plan = new RosterPlan();
  const days = monthDays(input.month);
  const active = new Set(ctx.employees.map((e) => e.id));

  // Phase 1, manager edits: copy each hand-edited cell into the grid and lock it, so later phases
  // can't change it. Skipped for people no longer active and dates outside the month.
  for (const entry of options.lockedEntries ?? []) {
    if (!active.has(entry.employeeId) || !days.includes(entry.date)) continue;
    // Leave approved after the edit wins over it: absences are hard facts, as in validateRoster.
    if (ctx.absences.get(entry.employeeId)?.has(entry.date)) continue;
    plan.set(entry.employeeId, entry.date, {
      status: entry.status,
      // Keep the edit, minus any brand-process paused or deleted since: it needs no cover now and
      // must not use up the person's daily capacity.
      brandProcessIds: entry.brandProcessIds.filter((id) => ctx.brandProcessById.has(id)),
      locked: true,
    });
  }

  // Phase 2, absences: every approved leave, comp-off or unavailable day becomes a fixed cell with
  // that status. These are hard rules; no later phase can put work on them.
  for (const [employeeId, absences] of ctx.absences) {
    for (const [date, reason] of absences) {
      plan.set(employeeId, date, { status: reason, brandProcessIds: [], locked: false });
    }
  }

  // Phases 3–6, each in its own file: days with nothing to cover and weekly offs (weeklyOffs.ts),
  // then work, assigned day by day (assignWork.ts), then the idle closed days of backups.
  markDaysWithoutWork(ctx, plan, days);
  planWeeklyOffs(ctx, plan);
  assignWork(ctx, plan);
  settleIdleClosedDays(ctx, plan, days);

  // Turn the grid into the output list: one entry per active employee per day, in a fixed order
  // (employees sorted by id, then dates).
  const entries: RosterEntry[] = [];
  for (const employee of ctx.employees) {
    for (const date of days) {
      const cell = plan.get(employee.id, date);
      entries.push({
        employeeId: employee.id,
        date,
        // An untouched cell = on duty with nothing assigned (e.g. a floater no one needed today).
        status: cell?.status ?? "WORK",
        brandProcessIds: cell?.brandProcessIds ?? [],
        isManualOverride: cell?.locked ?? false,
      });
    }
  }

  return {
    entries,
    compOffsEarned: earnedCompOffs(entries, input.holidays),
    // The generator doesn't judge its own work: validateRoster, the same checker used after manual
    // edits, produces the coverage and conflicts.
    ...validateRoster(input, entries),
  };
}
