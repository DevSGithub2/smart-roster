// [ENGINE · pure scheduling logic (no database, no UI)]
// generateRoster(input): builds a month's roster. Pure and deterministic: same input, same roster.
//
// Phases (CLAUDE.md §8):
//   1. manager-locked cells are kept as they are, unless the person is now away that day (W2)
//   2. approved leave, comp-offs and unavailable days (hard)
//   3. days with nothing to cover become a holiday or a weekly off (E3)
//   4. remaining weekly offs, chosen by coverage cost and preference (D7)
//   5. work: own brand-processes first, then listed backups for any shortfall (D1)
// The generator never judges its own output: the same validateRoster() that checks manual edits
// checks the generated roster, so gaps and broken rules are always reported the same way.

import { earnedCompOffs } from "./compOffs";
import { buildContext } from "./context";
import { monthDays } from "./dates";
import { validateRoster } from "./validate";
import { RosterPlan } from "./plan";
import { assignWork } from "./assignWork";
import { markDaysWithoutWork, planWeeklyOffs } from "./weeklyOffs";
import type { GenerateOptions, GeneratedRoster, RosterEntry, SchedulerInput } from "./types";

export function generateRoster(
  input: SchedulerInput,
  options: GenerateOptions = {},
): GeneratedRoster {
  const ctx = buildContext(input);
  const plan = new RosterPlan();
  const days = monthDays(input.month);
  const active = new Set(ctx.employees.map((e) => e.id));

  for (const entry of options.lockedEntries ?? []) {
    if (!active.has(entry.employeeId) || !days.includes(entry.date)) continue;
    // Leave approved after the edit wins over it: absences are hard facts, as in validateRoster.
    if (ctx.absences.get(entry.employeeId)?.has(entry.date)) continue;
    plan.set(entry.employeeId, entry.date, {
      status: entry.status,
      brandProcessIds: [...entry.brandProcessIds],
      locked: true,
    });
  }

  for (const [employeeId, absences] of ctx.absences) {
    for (const [date, reason] of absences) {
      plan.set(employeeId, date, { status: reason, brandProcessIds: [], locked: false });
    }
  }

  markDaysWithoutWork(ctx, plan, days);
  planWeeklyOffs(ctx, plan);
  assignWork(ctx, plan);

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
    ...validateRoster(input, entries),
  };
}
