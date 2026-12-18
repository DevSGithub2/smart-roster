// [ENGINE · pure scheduling logic (no database, no UI)]
// validateRoster(input, entries): finds every problem in a roster and explains it (PDF §3D, C5).
//
// It works on ANY roster: freshly generated, edited by a manager (E7), or generated before a leave
// was approved (F3). It never changes the roster; it only reports conflicts and suggests cover.

import { buildContext, type SchedulerContext } from "./context";
import { computeCoverage } from "./coverage";
import { formatDay, monthDays } from "./dates";
import { awayPhrase, bpLabel, joinNames, OFF_STATUSES, people, personName } from "./describe";
import { employeeConflicts } from "./employeeChecks";
import { entryKey, suggestCover, type EntryIndex } from "./suggestBackup";
import type {
  Conflict,
  ConflictType,
  CoverageCell,
  RosterEntry,
  SchedulerInput,
  ValidationResult,
} from "./types";

/**
 * Approved leave, comp-offs and unavailable days are hard facts. If the roster still shows someone
 * working or on a public holiday on such a day (e.g. leave approved after generation), they are
 * treated as away, so they are neither counted as cover nor suggested as cover. The reverse holds
 * too: if the roster shows an absence that no longer exists (the leave was cancelled or rejected
 * after generation), the person is free again (see `freedStatus`).
 */
function reconcile(ctx: SchedulerContext, entries: RosterEntry[]): RosterEntry[] {
  return (
    entries
      // Drop entries of people no longer active.
      .filter((e) => ctx.employeeById.has(e.employeeId))
      .map((e) => {
        // Replace any "working" entry on a day of approved absence with that absence.
        const away = ctx.absences.get(e.employeeId)?.get(e.date);
        if (away && !OFF_STATUSES.has(e.status)) return { ...e, status: away, brandProcessIds: [] };
        // An absence the generator wrote whose leave or unavailable day is gone: free the person.
        if (!away && !e.isManualOverride && ABSENCE_STATUSES.has(e.status)) {
          return { ...e, status: freedStatus(ctx, e.date), brandProcessIds: [] };
        }
        // A saved roster can still list a brand-process that was paused or deleted after it was
        // made. Nobody needs to cover it any more, so it must not count toward the person's daily
        // limit or their shifts (it has no shift, which used to read as a false SHIFT_CLASH).
        const live = e.brandProcessIds.filter((id) => ctx.brandProcessById.has(id));
        return live.length === e.brandProcessIds.length ? e : { ...e, brandProcessIds: live };
      })
  );
}

// The statuses that come from a leave, comp-off or unavailable-day record.
const ABSENCE_STATUSES: ReadonlySet<RosterEntry["status"]> = new Set([
  "LEAVE",
  "COMP_OFF",
  "UNAVAILABLE",
]);

/**
 * What a day becomes when its absence is cancelled after generation (PDF §3F: "approved leaves may
 * change"). Nothing is assigned automatically (the manager decides who covers what): on a public
 * holiday the person is simply off for it, otherwise they are working with nothing assigned, shown
 * as "• free to cover", so Fix it can suggest them. The checker then reports anything that follows,
 * e.g. a stretch of too many days in a row, with its usual fix. A cell the manager set by hand is
 * never touched.
 */
function freedStatus(ctx: SchedulerContext, date: string): RosterEntry["status"] {
  return ctx.holidays.has(date) ? "HOLIDAY" : "WORK";
}

/**
 * The roster as the checker sees it: approved absences win, cancelled ones free the person again,
 * inactive people and paused or deleted brand-processes drop out. Publishing credits comp-offs from this, so nobody earns one for a
 * holiday they are now on leave for.
 */
export function reconcileRoster(input: SchedulerInput, entries: RosterEntry[]): RosterEntry[] {
  return reconcile(buildContext(input), entries);
}

/** Why a brand-process is short, in words: who is away, or why on-duty people aren't on it. */
function explainShortfall(
  ctx: SchedulerContext,
  entries: EntryIndex,
  cell: CoverageCell,
): {
  type: ConflictType;
  cause: string;
  awayId: string | null;
} {
  // No primary at all: the brand-process simply has nobody assigned (D1).
  const primaries = ctx.primaries.get(cell.brandProcessId) ?? [];
  if (primaries.length === 0) {
    return { type: "NO_COVERAGE", cause: "Nobody is assigned to it as primary.", awayId: null };
  }
  const reasons: string[] = [];
  let awayId: string | null = null;
  // Otherwise ask each primary why they aren't covering it: away (remember the first absent
  // person), already at their daily limit, or just not rostered on it.
  for (const p of primaries) {
    const entry = entries.get(entryKey(p.id, cell.date));
    if (!entry || entry.brandProcessIds.includes(cell.brandProcessId)) continue;
    if (OFF_STATUSES.has(entry.status)) {
      awayId ??= p.id;
      reasons.push(`${p.name} is ${awayPhrase(entry.status)}`);
    } else if (entry.brandProcessIds.length >= p.maxBrandProcessesPerDay) {
      reasons.push(`${p.name} is already at their daily limit`);
    } else {
      reasons.push(`${p.name} is not rostered on it`);
    }
  }
  // Choose the conflict type from the cause: someone away -> D3; nobody covering -> D1; some cover
  // but not enough -> D4.
  const type: ConflictType = awayId
    ? "OFF_OR_LEAVE_ON_REQUIRED_DAY"
    : cell.assigned.length === 0
      ? "NO_COVERAGE"
      : "UNDER_MIN_STAFF";
  const cause = reasons.length > 0 ? `${joinNames(reasons)}.` : "";
  return { type, cause, awayId };
}

function coverageConflicts(
  ctx: SchedulerContext,
  entries: EntryIndex,
  coverage: CoverageCell[],
): Conflict[] {
  // One conflict for every coverage cell that is SHORT or UNCOVERED.
  return coverage
    .filter((cell) => cell.status !== "MET")
    .map((cell) => {
      const label = bpLabel(ctx, cell.brandProcessId);
      const day = formatDay(cell.date);
      const covering = cell.assigned.map((id) => personName(ctx, id));
      // The message has three parts: what is wrong (head), why (cause), and what can be done
      // (next).
      const head =
        covering.length === 0
          ? `${label} needs ${people(cell.required)} on ${day}, but nobody is covering it.`
          : `${label} needs ${people(cell.required)} on ${day}, but only ${joinNames(covering)} ${covering.length === 1 ? "is" : "are"} covering.`;
      const { type, cause, awayId } = explainShortfall(ctx, entries, cell);
      // Ask suggestBackup.ts who could fill this gap. The first 3 names go into the message; all of
      // them go into `candidates` for the Assign buttons.
      const candidates = suggestCover(ctx, entries, cell.brandProcessId, cell.date);
      const next =
        candidates.length > 0
          ? `Could cover: ${joinNames(candidates.slice(0, 3).map((c) => personName(ctx, c.employeeId)))}.`
          : "Nobody available can cover it: needs a manager decision (move a weekly off, add a backup, or accept the gap).";
      return {
        type,
        severity: "error" as const,
        date: cell.date,
        brandProcessId: cell.brandProcessId,
        employeeId: awayId,
        message: [head, cause, next].filter(Boolean).join(" "),
        candidates,
      };
    });
}

/** D5: one person away while they are primary on 2+ brands that need cover that day. */
function multiBrandConflicts(
  ctx: SchedulerContext,
  entries: RosterEntry[],
  coverage: Map<string, CoverageCell>,
): Conflict[] {
  const found: Conflict[] = [];
  for (const entry of entries) {
    // Only someone who is away that day can cause a multi-brand gap.
    if (!OFF_STATUSES.has(entry.status)) continue;
    // Their brand-processes that needed cover that day, grouped by brand.
    const required = (ctx.primaryOf.get(entry.employeeId) ?? []).filter((id) =>
      coverage.has(`${entry.date}|${id}`),
    );
    const byBrand = new Map<string, string[]>();
    for (const id of required) {
      const brand = ctx.brandProcessById.get(id)!.brandName;
      byBrand.set(brand, [...(byBrand.get(brand) ?? []), id]);
    }
    // Only one brand affected: that is already reported as a normal gap. D5 is about 2+ brands.
    if (byBrand.size < 2) continue;

    // For each affected brand: is it still uncovered, or who stepped in?
    const impacts = [...byBrand].map(([brand, ids]) => {
      const open = ids.filter((id) => coverage.get(`${entry.date}|${id}`)!.status !== "MET");
      const coveredBy = [
        ...new Set(ids.flatMap((id) => coverage.get(`${entry.date}|${id}`)!.assigned)),
      ];
      const text =
        open.length > 0
          ? "no cover"
          : `covered by ${joinNames(coveredBy.map((id) => personName(ctx, id)))}`;
      return { brand, gap: open.length > 0, text };
    });
    const gaps = impacts.filter((i) => i.gap).length;
    if (gaps === 0) continue;
    found.push({
      type: "MULTI_BRAND_GAP",
      severity: gaps >= 2 ? "error" : "warning",
      date: entry.date,
      brandProcessId: null,
      employeeId: entry.employeeId,
      message: `${personName(ctx, entry.employeeId)} is ${awayPhrase(entry.status)} on ${formatDay(entry.date)}, which affects ${byBrand.size} brands: ${impacts.map((i) => `${i.brand} (${i.text})`).join(", ")}.`,
      candidates: [],
    });
  }
  return found;
}

const SEVERITY_ORDER = { error: 0, warning: 1 } as const;

export function validateRoster(
  input: SchedulerInput,
  rosterEntries: RosterEntry[],
): ValidationResult {
  // Step 1: build the lookups, and reconcile the entries with today's data (approved absences,
  // inactive people, paused brand-processes).
  const ctx = buildContext(input);
  const entries = reconcile(ctx, rosterEntries);
  // Step 2: index entries by "employee|date", and compute coverage for every required day
  // (coverage.ts).
  const index: EntryIndex = new Map(entries.map((e) => [entryKey(e.employeeId, e.date), e]));
  const coverage = computeCoverage(ctx.required, entries);
  const coverageByKey = new Map(coverage.map((c) => [`${c.date}|${c.brandProcessId}`, c]));

  // Step 3: collect the three families of conflicts (coverage gaps, multi-brand gaps, per-person
  // rules) and sort them into a stable order: by date, errors first, then type and ids.
  const conflicts = [
    ...coverageConflicts(ctx, index, coverage),
    ...multiBrandConflicts(ctx, entries, coverageByKey),
    ...employeeConflicts(ctx, index, coverageByKey, monthDays(input.month)),
  ].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      a.type.localeCompare(b.type) ||
      (a.brandProcessId ?? "").localeCompare(b.brandProcessId ?? "") ||
      (a.employeeId ?? "").localeCompare(b.employeeId ?? ""),
  );
  return { coverage, conflicts };
}
