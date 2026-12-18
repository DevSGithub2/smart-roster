// [ENGINE · pure scheduling logic (no database, no UI)]
// Assigning work, day by day (CLAUDE.md §8 step 5). Each day runs three passes:
//   1. primaries fill their own brand-processes up to the minimum needed;
//   2. where a brand-process is still short, its listed backups step in (decision D1);
//   3. primaries with spare capacity join their own brand-processes as extra hands.
// Within pass 1 and 2 the SCARCEST brand-process goes first (fewest free people for what it needs),
// so a person who could cover two brand-processes is not used up on the one that had other options.
// Fair share (PDF §6): among backups of the same kind (floaters, then agents, then pod leads), the one
// called in the fewest days so far this month is asked first, so one floater does not carry every
// gap. Ties go by id, so the same input still gives the same roster.
// Gaps that remain are left as gaps. Validation flags them and suggests fixes; nobody is assigned
// to work they weren't set up for.

import { BACKUP_ORDER, restLimitOf, type SchedulerContext } from "./context";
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
  // A backup can be called in on a public holiday, but not in a week still short of weekly offs and
  // not if it would make a stretch of working days longer than the company limit. A day nobody has
  // touched is an ordinary working day.
  const statusOn = (day: ISODate) => plan.get(person.id, day)?.status ?? "WORK";
  if (holidayMustStayOff(ctx.input.month, person, date, statusOn, restLimitOf(ctx, person)))
    return false;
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

/** Brand-processes that need cover on a day, and how many people each needs. */
type Needed = Map<string, number>;

/** brand-process id -> the people to ask, in order (the context's primaries or backups). */
type Pool = Map<string, Employee[]>;

/**
 * The brand-processes still short today, scarcest first. Scarcity = everyone free to cover it
 * (primaries and backups) minus the people still missing; the lowest number has the fewest options.
 * Counting backups too means a brand-process with plenty of backups does not jump the queue and
 * use up a person that a brand-process with no other option needs. Ties go by id (determinism).
 */
function scarcestFirst(
  ctx: SchedulerContext,
  plan: RosterPlan,
  date: ISODate,
  needed: Needed,
): string[] {
  const slack = new Map<string, number>();
  for (const [bpId, need] of needed) {
    const missing = need - coveredBy(ctx, plan, bpId, date);
    if (missing <= 0) continue; // already covered: nothing to fill
    const bp = ctx.brandProcessById.get(bpId)!;
    const candidates = [...(ctx.primaries.get(bpId) ?? []), ...(ctx.backups.get(bpId) ?? [])];
    const free = candidates.filter((p) => canCover(ctx, plan, p, bp, date)).length;
    slack.set(bpId, free - missing);
  }
  return [...slack.keys()].sort((a, b) => slack.get(a)! - slack.get(b)! || a.localeCompare(b));
}

/** person id -> days they have been called in as a backup so far this month. */
type BackupCalls = Map<string, number>;

/**
 * The order to ask a pool in. Primaries keep their order. Backups: kind first (floaters, agents, pod
 * leads), then whoever has been called in the fewest days so far, then id. The sort is stable and the
 * list starts sorted by id, so ties keep the id order.
 */
function askOrder(people: Employee[], calls: BackupCalls | undefined): Employee[] {
  if (!calls) return people;
  return [...people].sort(
    (a, b) =>
      BACKUP_ORDER[a.role] - BACKUP_ORDER[b.role] ||
      (calls.get(a.id) ?? 0) - (calls.get(b.id) ?? 0),
  );
}

/**
 * Passes 1 and 2: ask the pool, scarcest brand-process first, until each reaches its minimum. For the
 * backup pass, `calls` is given: it decides who is asked first and counts each new call-in day.
 */
function fillToMinimum(
  ctx: SchedulerContext,
  plan: RosterPlan,
  date: ISODate,
  needed: Needed,
  pool: Pool,
  calls?: BackupCalls,
): void {
  for (const bpId of scarcestFirst(ctx, plan, date, needed)) {
    const bp = ctx.brandProcessById.get(bpId)!;
    let covered = coveredBy(ctx, plan, bpId, date);
    for (const person of askOrder(pool.get(bpId) ?? [], calls)) {
      if (covered >= needed.get(bpId)!) break;
      if (canCover(ctx, plan, person, bp, date)) {
        // Someone already called in today for another brand counts once per day, not per brand.
        const calledToday = plan
          .workload(person.id, date)
          .some((id) => ctx.backupOf.get(person.id)?.includes(id));
        plan.assign(person.id, date, bpId);
        if (calls && !calledToday) calls.set(person.id, (calls.get(person.id) ?? 0) + 1);
        covered++;
      }
    }
  }
}

/** Pass 3: primaries work their own process even beyond the minimum, if they have capacity left. */
function addExtraPrimaries(
  ctx: SchedulerContext,
  plan: RosterPlan,
  date: ISODate,
  needed: Needed,
): void {
  for (const bpId of [...needed.keys()].sort()) {
    const bp = ctx.brandProcessById.get(bpId)!;
    for (const person of ctx.primaries.get(bpId) ?? []) {
      if (canCover(ctx, plan, person, bp, date)) plan.assign(person.id, date, bpId);
    }
  }
}

export function assignWork(ctx: SchedulerContext, plan: RosterPlan): void {
  // Backup call-in days so far, so the next gap goes to whoever has covered least (fair share).
  const backupCalls: BackupCalls = new Map();
  // Go through the month one day at a time. `needed` = the brand-processes that need cover today,
  // and how many people each.
  for (const date of monthDays(ctx.input.month)) {
    const needed = ctx.required.get(date) ?? new Map<string, number>();
    // Minimums first (primaries, then backups), so extra hands never use up someone another
    // brand-process needs; extras last.
    fillToMinimum(ctx, plan, date, needed, ctx.primaries);
    fillToMinimum(ctx, plan, date, needed, ctx.backups, backupCalls);
    addExtraPrimaries(ctx, plan, date, needed);
  }
}
