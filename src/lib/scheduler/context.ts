// [ENGINE · pure scheduling logic (no database, no UI)]
// Lookups the generator needs again and again, built once per run. Every list is sorted, so the
// generator always visits people and brand-processes in the same order (determinism, CLAUDE.md §5).

import { buildAbsences, type AbsenceMap } from "./availability";
import { buildCoverageRequirements, type CoverageRequirements } from "./calendar";
import type { BrandProcess, Employee, ISODate, SchedulerInput } from "./types";
import type { RestLimit } from "./weeklyOffRule";

// Everything below is computed once per run and then only read. Keeping it in one object means each
// engine step takes one argument instead of ten.
export type SchedulerContext = {
  input: SchedulerInput;
  employees: Employee[];
  employeeById: Map<string, Employee>;
  brandProcessById: Map<string, BrandProcess>;
  /** brandProcessId -> primary employees */
  primaries: Map<string, Employee[]>;
  /** brandProcessId -> backup employees, in the order they should be asked */
  backups: Map<string, Employee[]>;
  /** employeeId -> brand-processes they are primary on */
  primaryOf: Map<string, string[]>;
  /** employeeId -> brand-processes they back up */
  backupOf: Map<string, string[]>;
  required: CoverageRequirements;
  absences: AbsenceMap;
  holidays: Set<ISODate>;
};

// Floaters exist to cover gaps, so they are asked first. Pod leads oversee the pod, so last.
export const BACKUP_ORDER = { floater: 0, agent: 1, pod_lead: 2 } as const;

// Sort helper: order things by id, so loops always visit them in the same order.
const byId = <T extends { id: string }>(a: T, b: T): number => a.id.localeCompare(b.id);

// Add a value to the list stored under a key, creating the list the first time.
function push<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

/** The limit on days worked in a row for one person: the company maximum and the days carried in. */
export function restLimitOf(ctx: SchedulerContext, person: Employee): RestLimit {
  return {
    maxConsecutiveWorkDays: ctx.input.maxConsecutiveWorkDays,
    carriedIn: ctx.input.workRunBeforeMonth[person.id] ?? 0,
  };
}

export function buildContext(input: SchedulerInput): SchedulerContext {
  // Step 1: active employees sorted by id, and quick id -> record lookups. Paused brand-processes
  // are left out entirely.
  const employees = input.employees.filter((e) => e.active).sort(byId);
  const employeeById = new Map(employees.map((e) => [e.id, e]));
  const brandProcessById = new Map(
    input.brandProcesses.filter((bp) => bp.active).map((bp) => [bp.id, bp]),
  );

  const primaries = new Map<string, Employee[]>();
  const backups = new Map<string, Employee[]>();
  const primaryOf = new Map<string, string[]>();
  const backupOf = new Map<string, string[]>();

  // Step 2: walk every assignment (sorted, for determinism) and file it under four lookups:
  // brand-process -> its primaries / backups, and person -> what they are primary / backup on.
  const assignments = [...input.assignments].sort(
    (a, b) =>
      a.brandProcessId.localeCompare(b.brandProcessId) || a.employeeId.localeCompare(b.employeeId),
  );
  for (const a of assignments) {
    const employee = employeeById.get(a.employeeId);
    if (!employee || !brandProcessById.has(a.brandProcessId)) continue; // inactive person or process
    if (a.kind === "primary") {
      push(primaries, a.brandProcessId, employee);
      push(primaryOf, employee.id, a.brandProcessId);
    } else {
      push(backups, a.brandProcessId, employee);
      push(backupOf, employee.id, a.brandProcessId);
    }
  }
  // Step 3: put each backup list in the order backups should be asked: floaters, then agents, then
  // pod leads.
  for (const list of backups.values()) {
    list.sort((a, b) => BACKUP_ORDER[a.role] - BACKUP_ORDER[b.role] || byId(a, b));
  }

  return {
    input,
    employees,
    employeeById,
    brandProcessById,
    primaries,
    backups,
    primaryOf,
    backupOf,
    // Step 4: add the coverage needs (calendar.ts) and the absences (availability.ts).
    required: buildCoverageRequirements(input),
    absences: buildAbsences(input),
    holidays: new Set(input.holidays.map((h) => h.date)),
  };
}
