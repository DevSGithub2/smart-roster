// [ENGINE · pure scheduling logic (no database, no UI)]
// Weekly offs (ASSUMPTIONS E1–E4, D3, D4). The NUMBER of offs per week is a hard rule; WHICH day is
// chosen by cost, so client coverage always beats a preferred day (PDF §3D, D7).

import { restLimitOf, type SchedulerContext } from "./context";
import { weekdayOf } from "./dates";
import type { RosterPlan } from "./plan";
import type { Employee, ISODate } from "./types";
import { weeksWithWeeklyOff } from "./weeklyOffRule";
import { workDaysAfter, workDaysBefore } from "./workRuns";

// Costs are ordered so that a higher tier always outweighs any mix of lower ones in practice:
//   a gap nobody can fill  >>  a stretch of work over the limit  >>  not the preferred day  >
//   needing a backup  >  that backup wanted the day off  >  crowding one day.
const COST = {
  gap: 100_000,
  tooLongStretch: 10_000,
  notPreferred: 500,
  backupNeeded: 100,
  backupWantedOff: 10,
  crowding: 1,
} as const;

// How many of these people are on duty on this date, not counting `except` (the person whose off we
// are planning).
const onDuty = (
  plan: RosterPlan,
  people: Employee[] | undefined,
  date: ISODate,
  except: string,
): number => (people ?? []).filter((p) => p.id !== except && !plan.isOff(p.id, date)).length;

/**
 * Does this person have own brand-processes, none of which is open on this date? Such a day is their
 * natural day off (ASSUMPTIONS E3): nothing of theirs needs cover.
 */
function isClosedOwnDay(ctx: SchedulerContext, employee: Employee, date: ISODate): boolean {
  const own = ctx.primaryOf.get(employee.id) ?? [];
  return own.length > 0 && !own.some((bpId) => ctx.required.get(date)?.has(bpId));
}

/**
 * What the client side would pay if this employee were off on this date: 0 when others cover,
 * 100 per person a backup has to replace, 100,000 per gap nobody can fill.
 */
function coverageCost(
  ctx: SchedulerContext,
  plan: RosterPlan,
  employee: Employee,
  date: ISODate,
): number {
  const needed = ctx.required.get(date);
  let cost = 0;

  // Their own brand-processes: can the other primaries, or else the backups, still cover?
  for (const bpId of ctx.primaryOf.get(employee.id) ?? []) {
    const need = needed?.get(bpId) ?? 0;
    const short = need - onDuty(plan, ctx.primaries.get(bpId), date, employee.id);
    if (short <= 0) continue;
    const backups = (ctx.backups.get(bpId) ?? []).filter(
      (p) => p.id !== employee.id && !plan.isOff(p.id, date),
    );
    // Short of primaries: backups fill what they can (100 each); anything left over is a real gap
    // (100,000 each).
    cost +=
      Math.min(short, backups.length) * COST.backupNeeded +
      Math.max(0, short - backups.length) * COST.gap;
    // A small extra cost for each backup who would be called in on a day they prefer off, so a
    // tie between days is not settled against a colleague's wish (soft, D7).
    cost +=
      backups.filter((p) => p.preferredOffDays.includes(weekdayOf(date))).length *
      COST.backupWantedOff;
  }

  // Brand-processes they back up: are they needed as a backup that day?
  for (const bpId of ctx.backupOf.get(employee.id) ?? []) {
    const need = needed?.get(bpId) ?? 0;
    const short = need - onDuty(plan, ctx.primaries.get(bpId), date, employee.id);
    if (short <= 0) continue;
    const otherBackups = onDuty(plan, ctx.backups.get(bpId), date, employee.id);
    cost += otherBackups >= short ? COST.backupNeeded : COST.gap;
  }
  return cost;
}

/**
 * If this employee took `date` off, would a stretch of working days still come out longer than the
 * company limit (E9)? Three things are checked:
 *  - every rest day of this week, not just the new one: a public holiday already in the plan ends a
 *    stretch too, and an off placed after it leaves the stretch before it too long;
 *  - the days after the month's last off, to the end of the month: the week that straddles into the
 *    next month earns its off there, so nothing in this month shortens that tail;
 *  - the same look at the last week, assuming the later weeks repeat this weekday. An off can never
 *    move later in the week from one week to the next without passing the limit, so an early weekday
 *    now can make the month's tail too long weeks before anyone looks at it.
 * A day nobody has touched yet is an ordinary working day.
 */
function stretchCost(
  ctx: SchedulerContext,
  plan: RosterPlan,
  employee: Employee,
  date: ISODate,
  week: ISODate[],
): number {
  const { month } = ctx.input;
  const { maxConsecutiveWorkDays: max, carriedIn } = restLimitOf(ctx, employee);
  const lastWeek = weeksWithWeeklyOff(month).at(-1) ?? [];
  // The day this weekday would fall on in the last week (this very day, when it is the last week).
  const repeated = lastWeek.find((day) => weekdayOf(day) === weekdayOf(date));
  const statusOn = (day: ISODate) =>
    day === date || day === repeated
      ? "WEEKLY_OFF"
      : (plan.get(employee.id, day)?.status ?? "WORK");

  const restsHere = week.filter((day) => statusOn(day) !== "WORK");
  const tooLongBefore = restsHere.some(
    (rest) => workDaysBefore(month, carriedIn, rest, statusOn) > max,
  );
  const lastRest = lastWeek.filter((day) => statusOn(day) !== "WORK").at(-1);
  const tooLongAfter = lastRest !== undefined && workDaysAfter(month, lastRest, statusOn) > max;
  return tooLongBefore || tooLongAfter ? COST.tooLongStretch : 0;
}

/** How much would it hurt for this employee to be off on this date? */
function offCost(
  ctx: SchedulerContext,
  plan: RosterPlan,
  employee: Employee,
  date: ISODate,
  offsOnDay: number,
  week: ISODate[],
): number {
  // Crowding: 1 point for every person already off that day, so offs spread across the week.
  let cost =
    offsOnDay * COST.crowding +
    coverageCost(ctx, plan, employee, date) +
    stretchCost(ctx, plan, employee, date, week);

  // The soft preference: +500 if this is not one of their preferred days. Small next to a gap, so
  // client coverage always wins (D7). A day with none of their own work open is their natural day
  // off, so a preference doesn't count against it.
  const prefers = employee.preferredOffDays;
  if (
    prefers.length > 0 &&
    !prefers.includes(weekdayOf(date)) &&
    !isClosedOwnDay(ctx, employee, date)
  )
    cost += COST.notPreferred;
  return cost;
}

/**
 * Days with nothing to cover come first (ASSUMPTIONS E3): for someone whose brand-processes are
 * all closed that day, it is a HOLIDAY (public holiday) or counts as their WEEKLY_OFF.
 * Floaters and pod leads have no own brand-processes: they are on duty unless it's a holiday.
 * Someone who is also a BACKUP keeps a closed day undecided instead: that day may be exactly when
 * a colleague's brand needs them, so planWeeklyOffs chooses their off by cost like everyone else's.
 */
export function markDaysWithoutWork(
  ctx: SchedulerContext,
  plan: RosterPlan,
  days: ISODate[],
): void {
  for (const employee of ctx.employees) {
    const own = ctx.primaryOf.get(employee.id) ?? [];
    const isBackup = ctx.backupOf.has(employee.id);
    for (const date of days) {
      if (plan.get(employee.id, date)) continue; // leave, comp-off or a manager's edit
      const isHoliday = ctx.holidays.has(date);
      // No brands of their own (floaters, pod leads): only a public holiday is marked; otherwise
      // they stay on duty for backup work.
      if (own.length === 0) {
        if (isHoliday)
          plan.set(employee.id, date, { status: "HOLIDAY", brandProcessIds: [], locked: false });
        continue;
      }
      if (!isClosedOwnDay(ctx, employee, date)) continue;
      // Own brands, none open today: a public holiday is HOLIDAY. Any other closed day is a
      // WEEKLY_OFF, unless the person is a backup and may be needed (decided in planWeeklyOffs).
      if (isHoliday)
        plan.set(employee.id, date, { status: "HOLIDAY", brandProcessIds: [], locked: false });
      else if (!isBackup)
        plan.set(employee.id, date, { status: "WEEKLY_OFF", brandProcessIds: [], locked: false });
    }
  }
}

/**
 * The last step of E3, after work is assigned. A backup kept a closed day of their own undecided
 * in case a colleague's brand needed them. If nobody did, nothing at all is open for them that day,
 * so it becomes their WEEKLY_OFF, as it already was for everyone who is not a backup. Without this
 * an idle Sunday would count as a day worked and could stretch their run past the limit.
 */
export function settleIdleClosedDays(
  ctx: SchedulerContext,
  plan: RosterPlan,
  days: ISODate[],
): void {
  for (const employee of ctx.employees) {
    if (!ctx.backupOf.has(employee.id)) continue;
    for (const date of days) {
      // Anything decided (an off, leave, a manager's edit, or cover work they were given) stays.
      if (plan.get(employee.id, date)) continue;
      if (!isClosedOwnDay(ctx, employee, date)) continue;
      plan.set(employee.id, date, { status: "WEEKLY_OFF", brandProcessIds: [], locked: false });
    }
  }
}

/**
 * The order people choose their off in, for one week. People with their own brands go before
 * backup-only people (floaters, pod leads), who must stay free on the days others rely on them.
 * Within each group the MOST CONSTRAINED choose first, so they are not left with a day someone more
 * flexible took:
 *   1. people with no choice at all (as many undecided days as weekly offs owed, e.g. on leave the
 *      rest of the week), because their day is fixed anyway and others must plan around it;
 *   2. then those with the fewest days that cost the client nothing.
 * Ties go by id (determinism).
 */
function planningOrder(ctx: SchedulerContext, plan: RosterPlan, week: ISODate[]): Employee[] {
  // Per person, computed once: [has a choice (0 = none, 1 = some), days that cost nothing].
  const options = new Map(
    ctx.employees.map((e) => {
      const undecided = week.filter((d) => !plan.get(e.id, d));
      const free = undecided.filter((d) => coverageCost(ctx, plan, e, d) < COST.backupNeeded);
      return [e.id, [undecided.length > e.weeklyOffCount ? 1 : 0, free.length]] as const;
    }),
  );
  const backupsLast = (e: Employee): number => (ctx.primaryOf.has(e.id) ? 0 : 1);
  return [...ctx.employees].sort((a, b) => {
    const [choiceA, freeA] = options.get(a.id)!;
    const [choiceB, freeB] = options.get(b.id)!;
    return (
      backupsLast(a) - backupsLast(b) ||
      choiceA - choiceB ||
      freeA - freeB ||
      a.id.localeCompare(b.id)
    );
  });
}

/**
 * The undecided days of a week in the order equal-cost days are tried (the first wins a tie): the
 * person's closed own-brand days first, because those are their natural days off, then the rest in
 * date order.
 */
function tryOrder(ctx: SchedulerContext, employee: Employee, days: ISODate[]): ISODate[] {
  const closed = days.filter((d) => isClosedOwnDay(ctx, employee, d));
  return [...closed, ...days.filter((d) => !closed.includes(d))];
}

/**
 * Gives every employee their weekly offs, one week at a time, in planningOrder.
 */
export function planWeeklyOffs(ctx: SchedulerContext, plan: RosterPlan): void {
  // How many people are already off on each date, for the crowding cost.
  const offsByDay = new Map<ISODate, number>();

  for (const week of weeksWithWeeklyOff(ctx.input.month)) {
    for (const employee of planningOrder(ctx, plan, week)) {
      // Days with nothing to cover may already count as weekly offs; only the rest are still owed.
      const alreadyOff = week.filter(
        (d) => plan.get(employee.id, d)?.status === "WEEKLY_OFF",
      ).length;
      let stillOwed = employee.weeklyOffCount - alreadyOff;
      while (stillOwed > 0) {
        // Only undecided days can become an off: not leave, not a holiday, not a manager's edit.
        const undecided = week.filter((d) => !plan.get(employee.id, d));
        if (undecided.length === 0) break; // away all week; nothing left to give
        // Try every undecided day of this week and keep the one with the lowest offCost; the first
        // of equal days (see tryOrder) wins.
        const candidates = tryOrder(ctx, employee, undecided);
        let best = candidates[0];
        let bestCost = Infinity;
        for (const date of candidates) {
          const cost = offCost(ctx, plan, employee, date, offsByDay.get(date) ?? 0, week);
          if (cost < bestCost) [best, bestCost] = [date, cost];
        }
        // Book the cheapest day as a weekly off, and remember that one more person is off that day.
        plan.set(employee.id, best, { status: "WEEKLY_OFF", brandProcessIds: [], locked: false });
        offsByDay.set(best, (offsByDay.get(best) ?? 0) + 1);
        stillOwed--;
      }
    }
  }
}
