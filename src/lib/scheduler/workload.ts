// [ENGINE · pure scheduling logic (no database, no UI)]
// What: Counts each person's share of the month's work: days worked, weekly offs, days away, public
//       public holidays off and worked, days called in as a backup, and their longest run of working days.
// Why:  PDF §6 asks for a fair spread of weekly offs and work. The generator spreads them (weekly offs
//       by cost, backups by "fewest call-ins first"); this makes the result visible, so the manager
//       can see the spread and who is carrying more than others.

import { buildContext } from "./context";
import type { Employee, ISODate, RosterEntry, SchedulerInput } from "./types";
import { workRuns } from "./workRuns";

export type WorkloadRow = {
  employeeId: string;
  name: string;
  role: Employee["role"];
  /** Days with status WORK. */
  workDays: number;
  weeklyOffs: number;
  /** Leave, comp-off and ad-hoc unavailability together. */
  daysAway: number;
  /** Public holidays taken off (status HOLIDAY). */
  holidaysOff: number;
  /** WORK on a public holiday (each one earns a comp-off). */
  holidaysWorked: number;
  /** Days covering at least one brand-process they are only a backup on. */
  backupDays: number;
  /** Longest run of working days, including days worked in a row just before the month. */
  longestRun: number;
};

export type WorkloadSummary = {
  rows: WorkloadRow[];
  /** Lowest and highest work days among people with no days away (leave would skew the spread). */
  workDaysRange: { min: number; max: number } | null;
  averageWorkDays: number;
  /** How many people were called in as a backup, and the lowest and highest count among them. */
  backupSpread: { people: number; min: number; max: number } | null;
  holidaysWorked: number;
  /** The company's limit on working days in a row, so a run over it can be marked. */
  runLimit: number;
};

const AWAY = new Set(["LEAVE", "COMP_OFF", "UNAVAILABLE"]);

/** One row per active employee, sorted by name, plus the headline spread. */
export function workloadOf(input: SchedulerInput, entries: RosterEntry[]): WorkloadSummary {
  const ctx = buildContext(input);
  // Group the month's entries by person, so each row is built from that person's days only.
  const byPerson = new Map<string, RosterEntry[]>();
  for (const e of entries) byPerson.set(e.employeeId, [...(byPerson.get(e.employeeId) ?? []), e]);

  const rows = ctx.employees.map((person): WorkloadRow => {
    const days = byPerson.get(person.id) ?? [];
    const statusOn = new Map<ISODate, RosterEntry["status"]>(days.map((d) => [d.date, d.status]));
    const backupOf = ctx.backupOf.get(person.id) ?? [];
    const count = (test: (d: RosterEntry) => boolean): number => days.filter(test).length;
    return {
      employeeId: person.id,
      name: person.name,
      role: person.role,
      workDays: count((d) => d.status === "WORK"),
      weeklyOffs: count((d) => d.status === "WEEKLY_OFF"),
      daysAway: count((d) => AWAY.has(d.status)),
      holidaysOff: count((d) => d.status === "HOLIDAY"),
      holidaysWorked: count((d) => d.status === "WORK" && ctx.holidays.has(d.date)),
      backupDays: count((d) => d.brandProcessIds.some((bp) => backupOf.includes(bp))),
      // Days worked in a row just before the month count too, as the checker counts them, so a
      // person with a "too many days in a row" error shows a run over the limit here as well.
      longestRun: Math.max(
        0,
        ...workRuns(input.month, input.workRunBeforeMonth[person.id] ?? 0, (d) =>
          statusOn.get(d),
        ).map((r) => r.days),
      ),
    };
  });
  rows.sort((a, b) => a.name.localeCompare(b.name));

  // The headline spread: work days among people with no days away, and backup call-ins.
  const present = rows.filter((r) => r.daysAway === 0).map((r) => r.workDays);
  const called = rows.filter((r) => r.backupDays > 0).map((r) => r.backupDays);
  const total = rows.reduce((sum, r) => sum + r.workDays, 0);
  return {
    rows,
    workDaysRange: present.length ? { min: Math.min(...present), max: Math.max(...present) } : null,
    averageWorkDays: rows.length ? Math.round((total / rows.length) * 10) / 10 : 0,
    backupSpread: called.length
      ? { people: called.length, min: Math.min(...called), max: Math.max(...called) }
      : null,
    holidaysWorked: rows.reduce((sum, r) => sum + r.holidaysWorked, 0),
    runLimit: input.maxConsecutiveWorkDays,
  };
}
