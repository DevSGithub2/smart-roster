// [ENGINE · pure scheduling logic (no database, no UI)]
// Weekly offs (ASSUMPTIONS E1–E4, D3, D4). The NUMBER of offs per week is a hard rule; WHICH day is
// chosen by cost, so client coverage always beats a preferred day (PDF §3D, D7).

import type { SchedulerContext } from "./context";
import { weekdayOf } from "./dates";
import type { RosterPlan } from "./plan";
import type { Employee, ISODate } from "./types";
import { weeksWithWeeklyOff } from "./weeklyOffRule";

// Costs are ordered so that a higher tier always outweighs any mix of lower ones in practice:
//   a gap nobody can fill  >>  not the preferred day  >  needing a backup  >  crowding one day.
const COST = { gap: 100_000, notPreferred: 500, backupNeeded: 100, crowding: 1 } as const;

// How many of these people are on duty on this date, not counting `except` (the person whose off we
// are planning).
const onDuty = (
  plan: RosterPlan,
  people: Employee[] | undefined,
  date: ISODate,
  except: string,
): number => (people ?? []).filter((p) => p.id !== except && !plan.isOff(p.id, date)).length;

/** How much would it hurt for this employee to be off on this date? */
function offCost(
  ctx: SchedulerContext,
  plan: RosterPlan,
  employee: Employee,
  date: ISODate,
  offsOnDay: number,
): number {
  // Start with the crowding cost: 1 point for every person already off that day, so offs spread
  // across the week.
  const needed = ctx.required.get(date);
  let cost = offsOnDay * COST.crowding;

  // Their own brand-processes: can the other primaries, or else the backups, still cover?
  for (const bpId of ctx.primaryOf.get(employee.id) ?? []) {
    const need = needed?.get(bpId) ?? 0;
    const short = need - onDuty(plan, ctx.primaries.get(bpId), date, employee.id);
    if (short <= 0) continue;
    const backups = onDuty(plan, ctx.backups.get(bpId), date, employee.id);
    // Short of primaries: backups fill what they can (100 each); anything left over is a real gap
    // (100,000 each).
    cost += Math.min(short, backups) * COST.backupNeeded + Math.max(0, short - backups) * COST.gap;
  }

  // Brand-processes they back up: are they needed as a backup that day?
  for (const bpId of ctx.backupOf.get(employee.id) ?? []) {
    const need = needed?.get(bpId) ?? 0;
    const short = need - onDuty(plan, ctx.primaries.get(bpId), date, employee.id);
    if (short <= 0) continue;
    const otherBackups = onDuty(plan, ctx.backups.get(bpId), date, employee.id);
    cost += otherBackups >= short ? COST.backupNeeded : COST.gap;
  }

  // Last, the soft preference: +500 if this is not one of their preferred days. Small next to a
  // gap, so client coverage always wins (D7).
  const prefers = employee.preferredOffDays;
  if (prefers.length > 0 && !prefers.includes(weekdayOf(date))) cost += COST.notPreferred;
  return cost;
}

/**
 * Days with nothing to cover come first (ASSUMPTIONS E3): for someone whose brand-processes are
 * all closed that day, it is a HOLIDAY (public holiday) or counts as their WEEKLY_OFF.
 * Floaters and pod leads have no own brand-processes: they are on duty unless it's a holiday.
 */
export function markDaysWithoutWork(
  ctx: SchedulerContext,
  plan: RosterPlan,
  days: ISODate[],
): void {
  for (const employee of ctx.employees) {
    // `own` = the brand-processes this person is primary on.
    const own = ctx.primaryOf.get(employee.id) ?? [];
    for (const date of days) {
      if (plan.get(employee.id, date)) continue; // leave, comp-off or a manager's edit
      const isHoliday = ctx.holidays.has(date);
      // Does any of their own brand-processes need cover today?
      const hasWork = own.some((bpId) => ctx.required.get(date)?.has(bpId));
      // No brands of their own (floaters, pod leads): only a public holiday is marked; otherwise
      // they stay on duty for backup work. Own brands but none open today: the day becomes HOLIDAY
      // or WEEKLY_OFF.
      if (own.length === 0) {
        if (isHoliday)
          plan.set(employee.id, date, { status: "HOLIDAY", brandProcessIds: [], locked: false });
      } else if (!hasWork) {
        const status = isHoliday ? "HOLIDAY" : "WEEKLY_OFF";
        plan.set(employee.id, date, { status, brandProcessIds: [], locked: false });
      }
    }
  }
}

/**
 * Gives every employee their weekly offs, one week at a time. People with their own brands choose
 * first; floaters and pod leads last, so they stay free on the days others rely on them as backups.
 */
export function planWeeklyOffs(ctx: SchedulerContext, plan: RosterPlan): void {
  // How many people are already off on each date, for the crowding cost.
  const offsByDay = new Map<ISODate, number>();
  // Planning order: people with their own brands first, then backup-only people (floaters, pod
  // leads).
  const backupsLast = (e: Employee): number => (ctx.primaryOf.has(e.id) ? 0 : 1);
  const order = [...ctx.employees].sort(
    (a, b) => backupsLast(a) - backupsLast(b) || a.id.localeCompare(b.id),
  );

  for (const week of weeksWithWeeklyOff(ctx.input.month)) {
    for (const employee of order) {
      // Days with nothing to cover may already count as weekly offs; only the rest are still owed.
      const alreadyOff = week.filter(
        (d) => plan.get(employee.id, d)?.status === "WEEKLY_OFF",
      ).length;
      let stillOwed = employee.weeklyOffCount - alreadyOff;
      while (stillOwed > 0) {
        // Only undecided days can become an off: not leave, not a holiday, not a manager's edit.
        const candidates = week.filter((d) => !plan.get(employee.id, d));
        if (candidates.length === 0) break; // away all week; nothing left to give
        // Try every undecided day of this week and keep the one with the lowest offCost.
        let best = candidates[0];
        let bestCost = Infinity;
        for (const date of candidates) {
          const cost = offCost(ctx, plan, employee, date, offsByDay.get(date) ?? 0);
          if (cost < bestCost) [best, bestCost] = [date, cost]; // ties keep the earlier date
        }
        // Book the cheapest day as a weekly off, and remember that one more person is off that day.
        plan.set(employee.id, best, { status: "WEEKLY_OFF", brandProcessIds: [], locked: false });
        offsByDay.set(best, (offsByDay.get(best) ?? 0) + 1);
        stillOwed--;
      }
    }
  }
}
