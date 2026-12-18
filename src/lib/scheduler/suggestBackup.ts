// [ENGINE · pure scheduling logic (no database, no UI)]
// Who could fill a coverage gap? (F1: "help the operations manager identify a possible resolution")
// Suggestions only: the manager decides and applies one. Candidates must be on duty that day (or on
// a public holiday, if they've had their weekly off that week), have spare capacity, and work the
// same shift, so applying a suggestion never breaks another hard rule. They're ranked by how
// natural a fit they are, then by how lightly loaded they are.

import { restLimitOf, type SchedulerContext } from "./context";
import { bpLabel, OFF_STATUSES } from "./describe";
import type { BrandProcess, CoverCandidate, Employee, ISODate, RosterEntry } from "./types";
import { holidayMustStayOff } from "./weeklyOffRule";

const MAX_SUGGESTIONS = 5;

/** entries indexed by "employeeId|date" */
export type EntryIndex = Map<string, RosterEntry>;

export const entryKey = (employeeId: string, date: ISODate): string => `${employeeId}|${date}`;

// Internal: a candidate plus the two numbers used to rank it.
type Ranked = CoverCandidate & { tier: number; load: number };

/** Lower tier = better fit. Returns undefined if the person has no reason to be suggested. */
function fit(
  ctx: SchedulerContext,
  person: Employee,
  bp: BrandProcess,
): { tier: number; reason: string } | undefined {
  // Best fit: a listed backup for this exact brand-process.
  if (ctx.backups.get(bp.id)?.some((b) => b.id === person.id)) {
    return { tier: 0, reason: `Listed backup for ${bpLabel(ctx, bp.id)}` };
  }
  // Next: people in the brand's own pod whose job is to help out (the floater, then the pod lead).
  const samePod = person.podId === bp.podId;
  if (person.role === "floater" && samePod) return { tier: 1, reason: "Floater in the same pod" };
  if (person.role === "pod_lead" && samePod)
    return { tier: 2, reason: "Pod lead of this brand's pod" };

  // Next: someone who already does the same process (e.g. CS) for another brand, so they know the
  // work.
  const sameProcess = [
    ...(ctx.primaryOf.get(person.id) ?? []),
    ...(ctx.backupOf.get(person.id) ?? []),
  ]
    .map((id) => ctx.brandProcessById.get(id))
    .find((other) => other && other.id !== bp.id && other.processCode === bp.processCode);
  if (sameProcess) {
    const where = samePod ? "" : " (another pod)";
    return {
      tier: samePod ? 3 : 4,
      reason: `Handles ${bp.processCode} for ${sameProcess.brandName}${where}`,
    };
  }
  // Last resort: a floater from another pod. Anyone else is not suggested.
  if (person.role === "floater") return { tier: 5, reason: "Floater in another pod" };
  return undefined;
}

export function suggestCover(
  ctx: SchedulerContext,
  entries: EntryIndex,
  brandProcessId: string,
  date: ISODate,
): CoverCandidate[] {
  const bp = ctx.brandProcessById.get(brandProcessId);
  if (!bp) return [];

  const ranked: Ranked[] = [];
  // Check every employee against the hard rules. `continue` moves on to the next person as soon as
  // one rule fails.
  for (const person of ctx.employees) {
    const entry = entries.get(entryKey(person.id, date));
    if (!entry || OFF_STATUSES.has(entry.status)) continue;
    if (entry.brandProcessIds.includes(bp.id)) continue; // already covering it
    const load = entry.brandProcessIds.length;
    const capacityLeft = person.maxBrandProcessesPerDay - load;
    if (capacityLeft <= 0) continue;
    const sameShift = entry.brandProcessIds.every(
      (id) => ctx.brandProcessById.get(id)?.shift === bp.shift,
    );
    if (!sameShift) continue;
    const statusOn = (day: ISODate) => entries.get(entryKey(person.id, day))?.status;
    if (holidayMustStayOff(ctx.input.month, person, date, statusOn, restLimitOf(ctx, person)))
      continue;
    const match = fit(ctx, person, bp);
    if (!match) continue;
    const onHoliday = entry.status === "HOLIDAY";
    const reason = onHoliday
      ? `${match.reason}; on a public holiday (earns a comp-off)`
      : match.reason;
    ranked.push({ employeeId: person.id, reason, capacityLeft, onHoliday, tier: match.tier, load });
  }

  // Rank: best tier first, then people not working a holiday, then the least busy, then id (for a
  // stable order). Keep the top 5 and drop the internal ranking fields.
  return ranked
    .sort(
      (a, b) =>
        a.tier - b.tier ||
        Number(a.onHoliday) - Number(b.onHoliday) ||
        a.load - b.load ||
        a.employeeId.localeCompare(b.employeeId),
    )
    .slice(0, MAX_SUGGESTIONS)
    .map(({ employeeId, reason, capacityLeft, onHoliday }) => ({
      employeeId,
      reason,
      capacityLeft,
      onHoliday,
    }));
}
