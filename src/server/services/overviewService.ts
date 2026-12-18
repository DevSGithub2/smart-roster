// [BACKEND · service]
// What: Builds everything the Overview page shows: team counts, live conflicts with names, roster
//       status.
// Why:  Conflicts are re-checked on every load, so a leave added after generation shows up straight
//       away (F3, R8).

import "server-only";
import type { MonthKey } from "@/lib/month";
import { rosterHref } from "@/lib/roster/links";
import { formatDay } from "@/lib/scheduler/dates";
import { conflictKey, diffConflicts, summarize, type RunSummary } from "@/lib/scheduler/summary";
import type {
  Conflict,
  ConflictType,
  ISODate,
  SchedulerInput,
  Severity,
} from "@/lib/scheduler/types";
import { validateRoster } from "@/lib/scheduler/validate";
import { loadSchedulerInput } from "@/server/db/monthData";
import { getRoster, getRosterEntries, getStoredConflictKeys } from "@/server/db/rosters";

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
  message: string;
  candidates: CandidateView[];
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
  if (!roster) return { month, team, roster: null, summary: null, conflicts: [] };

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
    conflicts: describeConflicts(input, conflicts),
  };
}

/** Replace ids with names so the page needs no lookups of its own. */
function describeConflicts(input: SchedulerInput, conflicts: Conflict[]): ConflictView[] {
  // Lookups from id to name, to "Brand · CS" label, and to the brand's roster page.
  const names = new Map(input.employees.map((e) => [e.id, e.name]));
  const labels = new Map(
    input.brandProcesses.map((bp) => [bp.id, `${bp.brandName} · ${bp.processCode}`]),
  );
  const name = (id: string): string => names.get(id) ?? "Removed employee";
  const brandHref = new Map(
    input.brandProcesses.map((bp) => [
      bp.id,
      rosterHref({ kind: "brand", id: bp.brandId }, input.month),
    ]),
  );

  return conflicts.map((c, index) => ({
    // The index keeps keys unique even if two conflicts ever share type, day and subject.
    key: `${conflictKey(c)}|${index}`,
    type: c.type,
    severity: c.severity,
    date: c.date,
    dayLabel: formatDay(c.date),
    brandProcessId: c.brandProcessId,
    brandHref: c.brandProcessId ? (brandHref.get(c.brandProcessId) ?? null) : null,
    brandProcess: c.brandProcessId
      ? (labels.get(c.brandProcessId) ?? "Removed brand-process")
      : null,
    employee: c.employeeId ? name(c.employeeId) : null,
    message: c.message,
    candidates: c.candidates.map((k) => ({
      employeeId: k.employeeId,
      name: name(k.employeeId),
      reason: k.reason,
      capacityLeft: k.capacityLeft,
    })),
  }));
}
