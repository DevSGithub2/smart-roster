// [ENGINE · pure scheduling logic (no database, no UI)]
// Assigning work, day by day (CLAUDE.md §8 step 5):
//   pass 1: everyone on duty covers their own brand-processes, up to their daily capacity;
//   pass 2: where a brand-process is still short, its listed backups step in (decision D1).
// Gaps that remain are left as gaps. Validation flags them and suggests fixes; nobody is assigned
// to work they weren't set up for.

import type { SchedulerContext } from "./context";
import { monthDays } from "./dates";
import type { RosterPlan } from "./plan";
import type { BrandProcess, Employee, ISODate } from "./types";
import { holidayMustStayOff } from "./weeklyOffRule";

function canCover(
  ctx: SchedulerContext,
  plan: RosterPlan,
  person: Employee,
  bp: BrandProcess,
  date: ISODate,
): boolean {
  // Rule 1: they must be on duty, and the cell must not be locked by a manager's edit.
  if (!plan.canTakeWork(person.id, date)) return false;
  // A backup can be called in on a public holiday, but not in a week still short of weekly offs.
  const statusOn = (day: ISODate) => plan.get(person.id, day)?.status;
  if (holidayMustStayOff(ctx.input.month, person, date, statusOn)) return false;
  // Rule 3: not already on this brand-process, and below their daily capacity (D2).
  const load = plan.workload(person.id, date);
  if (load.includes(bp.id) || load.length >= person.maxBrandProcessesPerDay) return false;
  // One shift per person per day (D2: incompatible shifts).
  return load.every((id) => ctx.brandProcessById.get(id)?.shift === bp.shift);
}

/** How many people already cover a brand-process on a day (including manager-locked cells). */
function coveredBy(ctx: SchedulerContext, plan: RosterPlan, bpId: string, date: ISODate): number {
  return ctx.employees.filter((e) => plan.workload(e.id, date).includes(bpId)).length;
}

export function assignWork(ctx: SchedulerContext, plan: RosterPlan): void {
  // Go through the month one day at a time. `needed` = the brand-processes that need cover today,
  // and how many people each.
  for (const date of monthDays(ctx.input.month)) {
    const needed = ctx.required.get(date) ?? new Map<string, number>();

    // Pass 1: own brand-processes. All available primaries work, even beyond the minimum: it's
    // their process, and extra hands on a shared process are not a problem.
    for (const bpId of needed.keys()) {
      const bp = ctx.brandProcessById.get(bpId)!;
      for (const person of ctx.primaries.get(bpId) ?? []) {
        if (canCover(ctx, plan, person, bp, date)) plan.assign(person.id, date, bpId);
      }
    }

    // Pass 2: backups, only up to the shortfall.
    for (const [bpId, need] of needed) {
      const bp = ctx.brandProcessById.get(bpId)!;
      // Count who already covers it (primaries from pass 1, plus manager-locked cells), then ask
      // the backups in order until the need is met.
      let covered = coveredBy(ctx, plan, bpId, date);
      for (const person of ctx.backups.get(bpId) ?? []) {
        if (covered >= need) break;
        if (canCover(ctx, plan, person, bp, date)) {
          plan.assign(person.id, date, bpId);
          covered++;
        }
      }
    }
  }
}
