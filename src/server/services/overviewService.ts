// [BACKEND · service]
// What: Builds everything the Overview page shows: team counts, live conflicts with names, roster
//       status, and for each conflict how to fix it (cover people, links to the right page). Also
//       finds, on demand, the days off that fix a "too many days in a row" error.
// Why:  Conflicts are re-checked on every load, so a leave added after generation shows up straight
//       away (F3, R8).

import "server-only";
import type { MonthKey } from "@/lib/month";
import { conflictGuide, type GuideLink } from "@/lib/roster/conflictGuide";
import { rosterHref } from "@/lib/roster/links";
import { formatDay } from "@/lib/scheduler/dates";
import { conflictKey, diffConflicts, summarize, type RunSummary } from "@/lib/scheduler/summary";
import { joinNames } from "@/lib/scheduler/describe";
import { DAY_OFF_FIXABLE, suggestDayOff } from "@/lib/scheduler/suggestDayOff";
import type {
  Conflict,
  ConflictType,
  ISODate,
  RosterEntry,
  SchedulerInput,
  Severity,
} from "@/lib/scheduler/types";
import { reconcileRoster, validateRoster } from "@/lib/scheduler/validate";
import { workloadOf, type WorkloadSummary } from "@/lib/scheduler/workload";
import { loadSchedulerInput } from "@/server/db/monthData";
import { getRoster, getRosterEntries, getStoredConflictKeys } from "@/server/db/rosters";
import { RosterActionError } from "./rosterService";

// Read model for the Overview page. Conflicts are re-checked live on every load (not read from the
// last saved check), so a leave added after generation shows up straight away (F3, R8).

export type CandidateView = {
  employeeId: string;
  name: string;
  reason: string;
  capacityLeft: number;
};

export type ConflictView = {
  key: string;
  type: ConflictType;
  severity: Severity;
  date: ISODate;
  dayLabel: string;
  brandProcessId: string | null;
  /** "Lumen · CS", or null for conflicts about a person rather than a brand-process. */
  brandProcess: string | null;
  /** Brand roster view of the brand-process, for "see it in the grid". */
  brandHref: string | null;
  employee: string | null;
  employeeId: string | null;
  message: string;
  candidates: CandidateView[];
  /** What to do, in one sentence, and links to the pages where it is done. */
  howToFix: string;
  links: GuideLink[];
};

/** One day off that fixes a rest-rule error, and who takes over the person's work that day. */
export type DayOffView = {
  date: ISODate;
  dayLabel: string;
  /** One line per cover person, e.g. "Divya Menon covers Hearth Candles · CS and Copper Cookware · CS". */
  covers: string[];
};

export type RosterStatusView = {
  /** rosters.version: sent back with "Assign", so the server can refuse a stale page. */
  version: number;
  status: "draft" | "published";
  generatedAt: string;
  publishedAt: string | null;
  publishedWithErrors: boolean;
  /** Difference between this live check and the last saved one (Generate / Validate / Publish). */
  sinceLastCheck: { newConflicts: number; resolvedConflicts: number };
};

export type MonthOverview = {
  month: MonthKey;
  team: { employees: number; pods: number; brands: number; brandProcesses: number };
  /** The three below are null / empty until a roster exists for the month. */
  roster: RosterStatusView | null;
  summary: RunSummary | null;
  conflicts: ConflictView[];
  /** Each person's share of the month's work (PDF §6 fair distribution). */
  workload: WorkloadSummary | null;
};

export async function getMonthOverview(month: MonthKey): Promise<MonthOverview> {
  // Load the month's data and its roster (if any) together.
  const [input, roster] = await Promise.all([loadSchedulerInput(month), getRoster(month)]);
  // Team counts for the stat cards. These work even before a roster exists.
  const activeBps = input.brandProcesses.filter((bp) => bp.active);
  const activeEmployees = input.employees.filter((e) => e.active);
  const team = {
    employees: activeEmployees.length,
    pods: new Set(activeEmployees.map((e) => e.podId)).size,
    brands: new Set(activeBps.map((bp) => bp.brandId)).size,
    brandProcesses: activeBps.length,
  };
  // No roster yet: the page shows the counts and an empty state.
  if (!roster) return { month, team, roster: null, summary: null, conflicts: [], workload: null };

  const [entries, saved] = await Promise.all([
    getRosterEntries(roster.id),
    getStoredConflictKeys(roster.id),
  ]);
  // Re-check live, so the page reflects today's leave and rules even if nobody pressed Validate.
  const { coverage, conflicts } = validateRoster(input, entries);
  return {
    month,
    team,
    roster: {
      version: roster.version,
      status: roster.status,
      generatedAt: roster.generated_at,
      publishedAt: roster.published_at,
      publishedWithErrors: roster.published_with_errors,
      sinceLastCheck: diffConflicts(saved, conflicts),
    },
    summary: summarize(coverage, conflicts),
    conflicts: describeConflicts(input, entries, conflicts),
    workload: workloadOf(input, entries),
  };
}

/** Replace ids with names, and add how to fix each conflict, so the page needs no lookups. */
function describeConflicts(
  input: SchedulerInput,
  entries: RosterEntry[],
  conflicts: Conflict[],
): ConflictView[] {
  // Lookups from id to name, to "Brand · CS" label, and to the brand's roster page.
  const names = new Map(input.employees.map((e) => [e.id, e.name]));
  const bpById = new Map(input.brandProcesses.map((bp) => [bp.id, bp]));
  const label = (id: string): string => {
    const bp = bpById.get(id);
    return bp ? `${bp.brandName} · ${bp.processCode}` : "Removed brand-process";
  };
  const name = (id: string): string => names.get(id) ?? "Removed employee";
  // Each person's status per day, as the validator sees it (approved leave wins), for the links.
  const statusOf = new Map(
    reconcileRoster(input, entries).map((e) => [`${e.employeeId}|${e.date}`, e.status]),
  );

  return conflicts.map((c, index) => {
    const bp = c.brandProcessId ? bpById.get(c.brandProcessId) : undefined;
    // The advice and links. (Days off for a rest-rule error are found later, on demand.)
    const guide = conflictGuide({
      type: c.type,
      month: input.month,
      date: c.date,
      brand: bp ? { id: bp.brandId, name: bp.brandName } : null,
      employee: c.employeeId ? { id: c.employeeId, name: name(c.employeeId) } : null,
      employeeStatus: c.employeeId ? (statusOf.get(`${c.employeeId}|${c.date}`) ?? null) : null,
      quickFixes: c.candidates.length,
    });
    return {
      // The index keeps keys unique even if two conflicts ever share type, day and subject.
      key: `${conflictKey(c)}|${index}`,
      type: c.type,
      severity: c.severity,
      date: c.date,
      dayLabel: formatDay(c.date),
      brandProcessId: c.brandProcessId,
      brandHref: bp ? rosterHref({ kind: "brand", id: bp.brandId }, input.month) : null,
      brandProcess: c.brandProcessId ? label(c.brandProcessId) : null,
      employee: c.employeeId ? name(c.employeeId) : null,
      employeeId: c.employeeId,
      message: c.message,
      candidates: c.candidates.map((k) => ({
        employeeId: k.employeeId,
        name: name(k.employeeId),
        reason: k.reason,
        capacityLeft: k.capacityLeft,
      })),
      ...guide,
    };
  });
}

/**
 * The days off that fix one "too many days in a row" or "weekly off missing" error, worked out when
 * the manager opens "Fix it" rather than on every page load: each option re-runs the full checker,
 * which is quick for one error but too slow for a hundred (e.g. after lowering the limit to 2).
 */
export async function findDaysOff(
  month: MonthKey,
  employeeId: string,
  type: ConflictType,
  date: ISODate,
): Promise<DayOffView[]> {
  const roster = await getRoster(month);
  if (!roster) throw new RosterActionError("There is no roster for this month yet.");
  const [input, entries] = await Promise.all([
    loadSchedulerInput(month),
    getRosterEntries(roster.id),
  ]);
  // The error as it stands now; the page may be out of date.
  const target = validateRoster(input, entries).conflicts.find(
    (c) =>
      DAY_OFF_FIXABLE.has(c.type) &&
      c.type === type &&
      c.employeeId === employeeId &&
      c.date === date,
  );
  if (!target) throw new RosterActionError("That problem is already fixed. Reload the page.");

  const names = new Map(input.employees.map((e) => [e.id, e.name]));
  const labels = new Map(
    input.brandProcesses.map((bp) => [bp.id, `${bp.brandName} · ${bp.processCode}`]),
  );
  return suggestDayOff(input, entries, target).map((option) => {
    // Group the cover by person, so one person taking three things reads as one line.
    const byPerson = new Map<string, string[]>();
    for (const k of option.covers) {
      byPerson.set(k.employeeId, [
        ...(byPerson.get(k.employeeId) ?? []),
        labels.get(k.brandProcessId) ?? "?",
      ]);
    }
    return {
      date: option.date,
      dayLabel: formatDay(option.date),
      covers: [...byPerson].map(
        ([id, work]) => `${names.get(id) ?? "Someone"} covers ${joinNames(work)}`,
      ),
    };
  });
}
