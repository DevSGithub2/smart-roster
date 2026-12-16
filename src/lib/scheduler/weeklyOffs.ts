// Weekly offs (ASSUMPTIONS E1–E4, D3, D4). The NUMBER of offs per week is a hard rule; WHICH day is
// chosen by cost, so client coverage always beats a preferred day (PDF §3D, D7).

import type { SchedulerContext } from "./context";
import { weekdayOf, weeksOfMonth } from "./dates";
import type { RosterPlan } from "./plan";
import type { Employee, ISODate } from "./types";

// Costs are ordered so that a higher tier always outweighs any mix of lower ones in practice:
//   a gap nobody can fill  >>  not the preferred day  >  needing a backup  >  crowding one day.
const COST = { gap: 100_000, notPreferred: 500, backupNeeded: 100, crowding: 1 } as const;

/** A week shorter than this (at a month edge) doesn't earn a weekly off (ASSUMPTIONS E4, D4). */
const MIN_DAYS_FOR_WEEKLY_OFF = 4;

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
  const needed = ctx.required.get(date);
  let cost = offsOnDay * COST.crowding;

  // Their own brand-processes: can the other primaries, or else the backups, still cover?
  for (const bpId of ctx.primaryOf.get(employee.id) ?? []) {
    const need = needed?.get(bpId) ?? 0;
    const short = need - onDuty(plan, ctx.primaries.get(bpId), date, employee.id);
    if (short <= 0) continue;
    const backups = onDuty(plan, ctx.backups.get(bpId), date, employee.id);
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
    const own = ctx.primaryOf.get(employee.id) ?? [];
    for (const date of days) {
      if (plan.get(employee.id, date)) continue; // leave, comp-off or a manager's edit
      const isHoliday = ctx.holidays.has(date);
      const hasWork = own.some((bpId) => ctx.required.get(date)?.has(bpId));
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
  const offsByDay = new Map<ISODate, number>();
  const backupsLast = (e: Employee): number => (ctx.primaryOf.has(e.id) ? 0 : 1);
  const order = [...ctx.employees].sort(
    (a, b) => backupsLast(a) - backupsLast(b) || a.id.localeCompare(b.id),
  );

  for (const week of weeksOfMonth(ctx.input.month)) {
    if (week.length < MIN_DAYS_FOR_WEEKLY_OFF) continue;
    for (const employee of order) {
      const alreadyOff = week.filter(
        (d) => plan.get(employee.id, d)?.status === "WEEKLY_OFF",
      ).length;
      let stillOwed = employee.weeklyOffCount - alreadyOff;
      while (stillOwed > 0) {
        // Only undecided days can become an off: not leave, not a holiday, not a manager's edit.
        const candidates = week.filter((d) => !plan.get(employee.id, d));
        if (candidates.length === 0) break; // away all week; nothing left to give
        let best = candidates[0];
        let bestCost = Infinity;
        for (const date of candidates) {
          const cost = offCost(ctx, plan, employee, date, offsByDay.get(date) ?? 0);
          if (cost < bestCost) [best, bestCost] = [date, cost]; // ties keep the earlier date
        }
        plan.set(employee.id, best, { status: "WEEKLY_OFF", brandProcessIds: [], locked: false });
        offsByDay.set(best, (offsByDay.get(best) ?? 0) + 1);
        stillOwed--;
      }
    }
  }
}
